from api.dashboard import WIDGETS
from api.db import StudentProfile, setting
from api.seed import seed
from api.tests.test_academics import API, login


def test_dashboard_layout_is_private_validated_and_upgraded_on_read(client, db):
    seed(db, setting("UNIHUB_SEED_PASSWORD"))
    student_id = login(client, 0)
    url = API + "/me/dashboard"
    first = client.get(url).json()
    assert first["layout"] == {
        "revision": 0, "order": list(WIDGETS), "hidden": [], "defaults": list(WIDGETS),
    }
    order = ["saved-notes", "current-term", "latest-resource", "course-target"]
    for invalid in [["made-up"], ["saved-notes", "saved-notes"], ["practice"]]:
        for key in ("order", "hidden"):
            data = {"expected_revision": 0, "order": order, "hidden": []}
            assert client.put(url, json={**data, key: invalid}).status_code == 422
    data = {"expected_revision": 0, "order": order, "hidden": ["latest-resource"]}
    assert client.put(url, json=data).status_code == 200
    assert client.put(url, json=data).status_code == 409

    login(client, 1)
    assert client.get(url).json()["layout"] == first["layout"]
    assert client.get(url).json()["targets"] == client.get(url).json()["notes"] == []
    login(client, 2)
    assert client.get(url).status_code == client.put(url, json=data).status_code == 403

    login(client, 0)
    assert client.get(url).json()["layout"]["order"] == [*order, "gpa"]
    profile = db.get(StudentProfile, student_id)
    profile.dashboard_layout = {
        "revision": 1, "order": ["retired", "saved-notes", "current-term"],
        "hidden": ["retired", "current-term"],
    }
    db.commit()
    migrated = client.get(url).json()["layout"]
    assert migrated["order"] == ["saved-notes", *WIDGETS[:3], "gpa"]
    assert migrated["hidden"] == ["current-term"]
