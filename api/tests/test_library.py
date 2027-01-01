import io
import json
from pathlib import Path

import pytest
from PIL import Image, ImageDraw
from reportlab.lib.utils import ImageReader  # type: ignore[import-untyped]
from reportlab.pdfgen.canvas import Canvas  # type: ignore[import-untyped]
from sqlalchemy import func, select

from api.db import Passage, ResourceVersion
from api.library_processing import process_job
from api.tests.test_academics import API, login

FIXTURE = Path(__file__).parents[2] / "examples/p03-circular-wait.pdf"
EXAMPLE = json.loads(FIXTURE.with_name("demo.json").read_text(encoding="utf-8"))["source"]


def create(client, metadata, pdf=None):
    files = {"file": ("source.pdf", pdf, "application/pdf")} if pdf is not None else None
    response = client.post(
        API + "/admin/resources", data={"metadata": json.dumps(metadata)}, files=files
    )
    assert response.status_code == 201, response.text
    item = response.json()
    return f"/resources/{item['id']}/versions/{item['version']}"


def preview(client, locator):
    response = client.get(API + "/admin" + locator)
    assert response.status_code == 200, response.text
    return response.json()


def action(client, locator, name, status=204, revision=None):
    revision = revision if revision is not None else preview(client, locator)["revision"]
    response = client.post(
        API + "/admin" + locator + "/actions/" + name,
        json={
            "expected_revision": revision,
        },
    )
    assert response.status_code == status, response.text


def search(client, library, **filters):
    response = client.get(
        API + "/resources",
        params={"q": library["title"], "course_id": library["course_id"], **filters},
    )
    assert response.status_code == 200, response.text
    return response.json()["items"]


def make_pdf(text=None):
    stream = io.BytesIO()
    pdf = Canvas(stream)
    if text:
        pdf.addPageLabel(0, style="ROMAN_LOWER", start=4)
        pdf.drawString(72, 700, text)
    else:
        pdf.rect(72, 500, 100, 100, fill=1)  # Marks on a page without a text layer.
    pdf.showPage()
    pdf.save()
    return stream.getvalue()


def test_review_publish_reprocess_and_revoke(client, db, library):
    original = create(client, {**library, "allow_download": True}, FIXTURE.read_bytes())
    location = original + "/pages/2"
    review = preview(client, original)
    assert review["status"] == "review" and review["job"]["attempts"] == 1
    assert [p["page"] for p in review["pages"]] == [1, 2]
    assert EXAMPLE["pages"][1]["text"] in " ".join(review["pages"][1]["text"].split())
    action(client, original, "publish", status=409)

    login(client, 0)
    assert search(client, library) == []
    assert client.get(API + location).status_code == 404
    assert client.get(API + location + "/image").status_code == 404
    action(client, original, "publish", status=403, revision=review["revision"])
    assert client.get(API + "/admin" + original).status_code == 403

    login(client, 2)
    outline = {
        "expected_revision": review["revision"],
        "chapter": "Concurrency",
        "topic": "Deadlock",
        "lesson": "Circular wait",
    }
    response = client.put(API + "/admin" + location + "/outline", json=outline)
    assert response.status_code == 204, response.text
    action(client, original, "approve", status=409, revision=review["revision"])
    action(client, original, "approve")
    login(client, 0)
    assert search(client, library) == []
    login(client, 2)
    action(client, original, "publish")
    action(client, original, "publish", status=409)

    login(client, 0)
    [result] = search(client, library, q="Circular wait", course_id=library["course_id"])
    assert (result["id"], result["version"]) == (review["id"], 1)
    assert [p["page"] for p in result["matches"]] == [2]
    opened = client.get(API + location)
    assert opened.status_code == 200 and opened.json()["passage"]["topic"] == "Deadlock"
    image = client.get(API + location + "/image")
    assert image.headers["content-type"] == "image/png"
    assert image.headers["cache-control"] == "no-store"
    assert image.headers["x-content-type-options"] == "nosniff"
    assert image.content != client.get(API + original + "/pages/1/image").content
    assert client.get(API + original + "/pages/0").status_code == 422
    assert client.get(API + original + "/pages/3").status_code == 404
    assert client.get(API + original + "/download").content == FIXTURE.read_bytes()
    anchor = API + "/me/library/bookmarks" + location.removeprefix("/resources")
    for _ in range(2):
        assert client.put(anchor).status_code == 204

    def anchors():
        items = client.get(API + "/me/library/bookmarks")
        assert items.status_code == 200
        return [row for row in items.json() if row["id"] == review["id"]]

    assert len(anchors()) == 1
    login(client, 1)
    assert anchors() == []
    assert client.delete(anchor).status_code == 204
    login(client, 0)
    assert len(anchors()) == 1

    login(client, 2)
    newer_pdf = make_pdf("The replacement edition opens with scheduler basics.")
    current = preview(client, original)
    payload = {"expected_revision": current["revision"]}
    posted = API + "/admin" + original + "/reprocess"
    replacement = client.post(posted, data=payload, files={"file": ("new.pdf", newer_pdf)})
    assert replacement.status_code == 201, replacement.text
    assert client.post(posted, data=payload).status_code == 409
    second = original.rsplit("/", 1)[0] + "/2"
    draft = preview(client, second)
    assert draft["page_count"] == 1 and draft["pages"][0]["printed_label"] == "iv"
    row_id = db.scalar(
        select(ResourceVersion.id).where(
            ResourceVersion.resource_id == review["id"],
            ResourceVersion.version == 2,
        )
    )
    process_job(db, row_id)
    assert db.scalar(select(func.count()).where(Passage.version_id == row_id)) == 1
    action(client, second, "approve")
    action(client, second, "publish")
    login(client, 0)
    assert search(client, library, q="circular wait") == []
    assert search(client, library, q="scheduler basics")[0]["version"] == 2
    assert client.get(API + second + "/pages/2").status_code == 404
    assert client.get(API + second + "/download").status_code == 403
    assert client.get(API + location + "/image").content == image.content
    assert client.get(API + location).json()["status"] == "superseded"

    login(client, 2)
    action(client, original, "revoke")
    login(client, 0)
    for suffix in ("/pages/2", "/pages/2/image", "/download"):
        assert client.get(API + original + suffix).status_code == 404
    [bookmark] = anchors()
    assert bookmark == {"id": review["id"], "version": 1, "status": "revoked", "page": 2}
    assert client.put(anchor).status_code == 404
    assert client.delete(anchor).status_code == 204
    assert anchors() == []


def scanned_lessons(body=False):
    stream = io.BytesIO()
    pdf = Canvas(stream)
    image = Image.new("RGB", (400, 60), "white")
    ImageDraw.Draw(image).text((12, 10), "The secret device is a projector.", fill="black")
    for page in (1, 2):
        pdf.drawString(40, 750, "Operating systems lecture")
        pdf.drawImage(ImageReader(image), 40, 500)
        if body:
            pdf.drawString(40, 400, "Queues store jobs." if page == 1 else "Stacks store frames.")
        pdf.drawString(40, 40, f"Team materials | Page {page} of 2")
        pdf.showPage()
    pdf.save()
    return stream.getvalue()


def test_boilerplate_review(client, library):
    location = create(client, library, scanned_lessons())
    item = preview(client, location)
    assert item["page_count"] == 2
    assert item["job"]["status"] == "held"
    assert item["warnings"] == {"1": "boilerplate", "2": "boilerplate"}
    action(client, location, "approve", status=409)
    assert client.get(API + "/admin" + location + "/pages/2/image").status_code == 200
    corrected = create(client, library, scanned_lessons(body=True))
    assert preview(client, corrected)["warnings"] == {}
    action(client, corrected, "approve")
    action(client, corrected, "publish")
    login(client, 0)
    assert search(client, library, q="Stacks")[0]["matches"][0]["page"] == 2


@pytest.mark.parametrize(("content", "status"), [(make_pdf(), "held"), (b"%PDF-1.7\n", "failed")])
def test_unreadable_stays_hidden_and_retries(client, library, content, status):
    locator = create(client, library, content)
    review = preview(client, locator)
    assert review["status"] == "draft" and review["job"]["status"] == status
    assert review["pages"] == []
    if status == "held":
        assert review["page_count"] == 1
        assert client.get(API + "/admin" + locator + "/pages/1/image").status_code == 200
    action(client, locator, "approve", status=409)
    action(client, locator, "retry")
    action(client, locator, "retry", status=409, revision=review["revision"])
    retried = preview(client, locator)
    assert retried["job"]["status"] == status and retried["job"]["attempts"] == 2
    login(client, 0)
    assert search(client, library) == []
    assert client.get(API + locator + "/pages/1").status_code == 404


def test_browse_only_filters_and_validation(client, library):
    origin = client.get(API + "/catalog").json()[0]["university_id"]
    for url in ("javascript:alert(1)", "https://user:pass@example.invalid"):
        response = client.post(
            API + "/admin/resources",
            data={
                "metadata": json.dumps({**library, "external_url": url}),
            },
        )
        assert response.status_code == 422
    locator = create(
        client,
        {
            **library,
            "institution_id": origin,
            "external_url": "https://example.invalid/reference",
            "language": "ar",
            "level": "advanced",
            "kind": "reference",
        },
    )
    assert preview(client, locator)["status"] == "draft"
    action(client, locator, "review")
    action(client, locator, "approve")
    action(client, locator, "return")
    action(client, locator, "publish", status=409)
    action(client, locator, "review")
    action(client, locator, "approve")
    action(client, locator, "publish")
    login(client, 0)
    [result] = search(
        client,
        library,
        institution_id=origin,
        course_id=library["course_id"],
        format="link",
        language="ar",
        level="advanced",
        kind="reference",
    )
    assert result["page_count"] == 0 and result["matches"] == []
    assert result["external_url"] == "https://example.invalid/reference"
    assert search(client, library, institution_id=0) == []
    assert search(client, library, format="pdf") == []
    assert search(client, library, language="en") == []
    assert client.get(API + locator + "/pages/1").status_code == 404
    assert client.get(API + locator + "/download").status_code == 403
    anchor = API + "/me/library/bookmarks" + locator.removeprefix("/resources")
    assert client.put(anchor + "/pages/1").status_code == 404
    assert client.put(anchor + "/pages/0").status_code == 204
