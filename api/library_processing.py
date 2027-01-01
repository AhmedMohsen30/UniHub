"""Local PDF processing. Files are never served by a static mount."""

import io
import logging
import os
import re
from collections import Counter
from collections.abc import Sequence
from contextlib import closing
from datetime import UTC, datetime, timedelta
from pathlib import Path
from threading import Lock
from typing import BinaryIO
from uuid import uuid4

from pypdfium2 import PdfDocument, PdfiumError  # type: ignore[import-untyped]
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from api.auth import engine
from api.db import ROOT, Passage, ProcessingJob, ResourceVersion, mode, settings
from api.passage_text import sentences

PROCESSOR = "pdfium-v1"
MAX_BYTES = 20 * 1024 * 1024
MAX_PAGES = 300
MAX_PAGE_CHARS = 100_000
RETRY_AFTER = timedelta(minutes=5)
pdfium_lock = Lock()
log = logging.getLogger(__name__)


class PdfProblem(ValueError):
    pass


def academic_file(key: str) -> Path:
    root = os.getenv("UNIHUB_FILE_ROOT") or settings.get("UNIHUB_FILE_ROOT") or ".local/files"
    return ROOT / root / mode / "academic" / f"{key}.pdf"


def store_pdf(file: BinaryIO) -> str:
    key = uuid4().hex
    path = academic_file(key)
    first = file.read(1024)
    if b"%PDF-" not in first:
        raise PdfProblem("pdf_required")
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("xb") as destination:
        try:
            size = destination.write(first)
            while chunk := file.read(64 * 1024):
                size += len(chunk)
                if size > MAX_BYTES:
                    raise PdfProblem("pdf_too_large")
                destination.write(chunk)
        except BaseException:
            destination.close()
            path.unlink(missing_ok=True)
            raise
    return key


def extract(path: Path, version_id: int, title: str):
    passages: list[Passage] = []
    labels: list[str | None] = []
    with pdfium_lock, closing(PdfDocument(path)) as document:
        if not 0 < len(document) <= MAX_PAGES:
            raise PdfProblem("pdf_page_limit")
        headings: dict[int, dict[int, str]] = {}
        for bookmark in document.get_toc(max_depth=3):
            destination = bookmark.get_dest()
            heading = bookmark.get_title().strip()
            if destination is not None and heading:
                headings.setdefault(destination.get_index(), {})[bookmark.level] = heading
        outline: dict[int, str] = {}
        for index in range(len(document)):
            for level, heading in sorted(headings.get(index, {}).items()):
                outline = {depth: value for depth, value in outline.items() if depth < level}
                outline[level] = heading.replace("\x00", "")[:180]
            labels.append(document.get_page_label(index).replace("\x00", "").strip()[:80] or None)
            with closing(document[index]) as page, closing(page.get_textpage()) as text_page:
                if text_page.count_chars() > MAX_PAGE_CHARS:
                    raise PdfProblem("pdf_text_limit")
                raw = text_page.get_text_bounded().replace("\x00", "")
            lines = [" ".join(line.split()) for line in raw.splitlines() if line.strip()]
            body = "\n".join(lines)
            if not body:
                continue
            number = index + 1
            first_label = next(
                (
                    line
                    for line in lines
                    if 3 <= len(line) <= 75 and not line.isupper() and re.search(r"[^\W\d_]", line)
                ),
                title,
            )
            passages.append(
                Passage(
                    version_id=version_id,
                    ordinal=number,
                    page=number,
                    body=body,
                    chapter=outline.get(0, title),
                    topic=outline.get(1, first_label),
                    lesson=outline.get(2, outline.get(1, first_label)),
                )
            )
    return labels, passages


PAGE_NUMBER = re.compile(
    r"^[\W_]*(?:(?:page|p\.?|صفحة|الصفحة)\s*)?\d+(?:\s*(?:of|/|من)\s*\d+)?[\W_]*$", re.IGNORECASE
)


def lesson_text(passages: Sequence[Passage]) -> dict[int, str]:
    """Re-evaluate the original text layer, including rows processed before P04."""

    def key(line: str) -> str:
        return re.sub(r"\d+", "#", line.casefold())

    pages = {
        p.page: [line for line in p.body.splitlines() if not PAGE_NUMBER.fullmatch(line)]
        for p in passages
    }
    # Count distinct physical pages, never repeated occurrences within one page.
    counts = Counter(
        item for lines in pages.values() for item in {key(s) for s in lines[:2] + lines[-2:]}
    )
    result = {}
    for number, lines in pages.items():
        body = "\n".join(
            line for i, line in enumerate(lines) if 2 <= i < len(lines) - 2 or counts[key(line)] < 2
        )
        if sum(ch.isalpha() for ch in body) >= 8:
            result[number] = body
    return result


def page_warnings(labels: Sequence[str | None], passages: Sequence[Passage]) -> dict[int, str]:
    usable = lesson_text(passages)
    present = {
        row.page
        for row in passages
        if sum(ch.isalpha() for ch in row.body) >= 8
        or all(PAGE_NUMBER.fullmatch(line) for line in row.body.splitlines())
    }
    return {
        page: "boilerplate" if page in present else "text_missing"
        for page in range(1, len(labels) + 1)
        if page not in usable
    }


def highlight_regions(key: str, number: int, body: str) -> list[dict]:
    """Percentage rectangles on the same PDF as the reader. Text view is the fallback."""
    regions = []
    try:
        with (
            pdfium_lock,
            closing(PdfDocument(academic_file(key))) as document,
            closing(document[number - 1]) as page,
            closing(page.get_textpage()) as text,
        ):
            if page.get_rotation() or len(body) > 16000:
                return []
            x0, y0, x1, y1 = page.get_bbox()
            for sentence in dict.fromkeys(sentences(body)):
                if not 8 <= len(sentence) <= 700:
                    continue
                with closing(text.search(sentence, match_case=True)) as search:
                    match = search.get_next()
                if not match:
                    continue
                boxes = []
                for i in range(text.count_rects(*match)):
                    left, bottom, right, top = text.get_rect(i)
                    boxes.append(
                        [
                            100 * (left - x0) / (x1 - x0),
                            100 * (y1 - top) / (y1 - y0),
                            100 * (right - left) / (x1 - x0),
                            100 * (top - bottom) / (y1 - y0),
                        ]
                    )
                if boxes:
                    regions.append({"text": sentence, "boxes": boxes})
                if len(regions) == 60:
                    break
    except (PdfiumError, OSError, ValueError, IndexError, ZeroDivisionError):
        return []
    return regions


def page_png(key: str, physical_page: int) -> bytes:
    with (
        pdfium_lock,
        closing(PdfDocument(academic_file(key))) as document,
        closing(document[physical_page - 1]) as page,
    ):
        # Bound the raster even when source dimensions are unusually large.
        scale = min(2.75, 1800 / max(page.get_size()))
        with closing(page.render(scale=scale, draw_annots=True)) as bitmap:
            image = io.BytesIO()
            bitmap.to_pil().save(image, format="PNG")
            return image.getvalue()


def version_job(db: Session, version_id: int) -> ProcessingJob:
    job = db.scalar(
        select(ProcessingJob).where(
            ProcessingJob.version_id == version_id, ProcessingJob.processor == PROCESSOR
        )
    )
    assert job is not None
    return job


def retryable(job: ProcessingJob) -> bool:
    return job.status in {"queued", "held", "failed"} or (
        job.status == "running"
        and job.started_at is not None
        and datetime.now(UTC) - job.started_at >= RETRY_AFTER
    )


def process_job(db: Session, version_id: int) -> None:
    version = db.get(ResourceVersion, version_id, with_for_update=True, populate_existing=True)
    if not version or version.status != "draft" or not version.file_key:
        return
    job = version_job(db, version_id)
    if job.status != "queued":
        return
    job.status = "running"
    job.error = None
    job.started_at = datetime.now(UTC)
    job.attempts += 1
    attempt = job.attempts
    key, title = version.file_key, version.title
    db.commit()

    labels: list[str | None] = []
    passages: list[Passage] = []
    problem = None
    try:
        labels, passages = extract(academic_file(key), version_id, title)
    except PdfProblem as exc:
        problem = str(exc)
    except (PdfiumError, ValueError, OSError):
        log.exception("Could not extract PDF for version row %s", version_id)
        problem = "pdf_unreadable"

    version = db.get(ResourceVersion, version_id, with_for_update=True, populate_existing=True)
    job = version_job(db, version_id)
    if version is None or job.status != "running" or job.attempts != attempt:
        return
    db.execute(delete(Passage).where(Passage.version_id == version_id))
    db.add_all(passages)
    version.page_labels = labels
    version.revision += 1
    if problem:
        job.status, job.error = "failed", problem
    elif page_warnings(labels, passages):
        job.status, job.error = "held", "text_missing"
    else:
        job.status = "ready"
        version.status = "review"
    db.commit()


def run_job(version_id: int) -> None:
    with Session(engine) as db:
        process_job(db, version_id)


if __name__ == "__main__":
    with Session(engine) as db:
        pending = list(
            db.scalars(
                select(ProcessingJob.version_id).where(
                    ProcessingJob.processor == PROCESSOR, ProcessingJob.status == "queued"
                )
            )
        )
    for pending_version in pending:
        run_job(pending_version)
