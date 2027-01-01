"""Lexical retrieval over approved, physically addressable PDF passages."""

import re
from typing import Literal, Self

from fastapi import HTTPException
from pydantic import Field, model_validator
from sqlalchemy import select
from sqlalchemy.orm import Session

from api.academic_inputs import Id, Input
from api.db import Course, Passage, ProcessingJob, Resource, ResourceVersion
from api.library import AVAILABLE, Language, available_row, require_page
from api.library_processing import PROCESSOR, academic_file, lesson_text
from api.passage_text import COMMAND, sentences


class Context(Input):
    courseId: Id
    resourceId: Id | None = None
    version: Id | None = None
    page: Id | None = None
    selection: str | None = Field(default=None, min_length=1, max_length=1200)
    scope: Literal["page", "file", "course", "versions"] = "page"

    @model_validator(mode="after")
    def location(self) -> Self:
        if not (self.resourceId and self.version and self.page) and (
            self.scope != "course"
            or any((self.resourceId, self.version, self.page, self.selection))
        ):
            raise ValueError("Incomplete locator")
        return self


class Question(Input):
    text: str = Field(min_length=1, max_length=1200, pattern=r"^[^\x00]+$")
    context: Context
    language: Language
    style: Literal["simple", "steps"] = "simple"


class Locator(Input):
    resourceId: Id
    version: Id
    page: Id
    passageId: Id


class Claim(Input):
    source: Locator
    quote: str = Field(min_length=1, max_length=700)


class Hit(Claim):
    title: str
    score: int


PAGE_ONLY = re.compile(
    r"\b(this page|current page|page only|page alone|el saf7a|elsaf7a|"
    r"الصفحة دي|الصفحه دي|هذه الصفحة|الصفحة الحالية|الصفحة فقط)\b",
    re.IGNORECASE,
)
FILLERS = """what which is are a an does do how the where who here this that mean means
define explain please example in on for to of from it me about only page current text selected
selection device step by simple يعني ايه إيه ما هو هي اشرح اشرحلي لي في من المثال ده دي دا
الصفحة الصفحه الجزء المحدد بس ممكن يعنيلي يعنيه ya3ni ya3ny eh eih ehh fe fi el da dah
de di eshra7 eshra7ly اشرحلى mesal elmesal saf7a elsaf7a"""
STOP = set(FILLERS.split())
ALIASES = {
    "الانتظار": "wait",
    "الدائري": "circular",
    "الدائرى": "circular",
    "الطابعة": "printer",
    "الماسح": "scanner",
    "الضوئي": "scanner",
    "holds": "hold",
    "holding": "hold",
    "waits": "wait",
    "waiting": "wait",
}


def terms(text: str) -> set[str]:
    words = re.findall(r"\w+", text.casefold())
    return {ALIASES.get(word, word) for word in words if word not in STOP}


def scope_for(question: Question) -> str:
    return "page" if PAGE_ONLY.search(question.text) else question.context.scope


def retrieve(db: Session, question: Question) -> list[Hit]:
    ctx = question.context
    scope = scope_for(question)
    if ctx.resourceId and ctx.version and ctx.page:
        current, course, _ = available_row(db, ctx.resourceId, ctx.version)
        require_page(current, ctx.page)
        if course.id != ctx.courseId or course.archived:
            raise HTTPException(404, "source_unavailable")
        active = db.get(Passage, (current.id, ctx.page))
        if not active or (
            ctx.selection and " ".join(ctx.selection.split()) not in " ".join(active.body.split())
        ):
            raise HTTPException(422, "invalid_selection")
    elif scope != "course":
        return []

    query = (
        select(ResourceVersion)
        .join(Resource, Resource.id == ResourceVersion.resource_id)
        .join(Course, Course.id == Resource.course_id)
        .join(ProcessingJob, ProcessingJob.version_id == ResourceVersion.id)
        .where(
            Course.id == ctx.courseId,
            ~Course.archived,
            ResourceVersion.approved_at.is_not(None),
            ResourceVersion.published_at.is_not(None),
            ResourceVersion.status.in_(AVAILABLE),
            ResourceVersion.file_key.is_not(None),
            ProcessingJob.processor == PROCESSOR,
            ProcessingJob.status == "ready",
        )
    )
    if scope == "course":
        query = query.where(ResourceVersion.status == "published")
    else:
        query = query.where(ResourceVersion.resource_id == ctx.resourceId)
        if scope != "versions":
            query = query.where(ResourceVersion.version == ctx.version)

    keywords = terms(question.text)
    symbols = set(re.findall(r"\b[A-Z]\b", question.text))
    selected = " ".join((ctx.selection or "").split())
    include_example = question.style == "steps" or re.search(
        r"\b(here|example|المثال|مثال)\b", question.text, re.IGNORECASE
    )
    if COMMAND.search(question.text) or (
        not keywords
        and not selected
        and (scope != "page" or not re.search(r"explain|اشرح|eshra7", question.text, re.IGNORECASE))
    ):
        return []
    ranked = []
    for version in db.scalars(query.order_by(ResourceVersion.id)):
        if not version.file_key or not academic_file(version.file_key).is_file():
            continue
        passages = db.scalars(
            select(Passage).where(Passage.version_id == version.id).order_by(Passage.ordinal)
        ).all()
        for page, body in lesson_text(passages).items():
            if page > len(version.page_labels) or (scope == "page" and page != ctx.page):
                continue
            here = (version.resource_id, version.version, page) == (
                ctx.resourceId,
                ctx.version,
                ctx.page,
            )
            source = Locator(
                resourceId=version.resource_id, version=version.version, page=page, passageId=page
            )
            fragments = list(sentences(body))
            normalized = " ".join(body.split())
            for index, sentence in enumerate(fragments):
                if not 8 <= len(sentence) <= 700 or COMMAND.search(sentence):
                    continue
                match = here and bool(selected) and (selected in sentence or sentence in selected)
                words = terms(sentence)
                if not symbols.issubset(re.findall(r"\b[A-Z]\b", sentence)):
                    continue
                if (
                    "hold" in keywords
                    and symbols
                    and not any(re.search(rf"\b{s} holds?\b", sentence) for s in symbols)
                ):
                    continue
                if (
                    not words
                    or not keywords.issubset(words)
                    or (not keywords and selected and not match)
                ):
                    continue
                # Prefer the selected span, then the active page and direct definitions.
                score = 100 * int(match) + 10 * int(here) + 2 * int(" means " in sentence)
                score += len(keywords) * 10 // len(words)
                # Keep an immediately following worked example with its definition.
                # Never bridge omitted lines or a page boundary.
                quote = sentence
                if include_example and index + 1 < len(fragments):
                    example = fragments[index + 1]
                    if example.startswith(
                        ("Here ", "For example", "In this example", "مثال", "هنا ")
                    ):
                        pair = sentence + " " + example
                        if len(pair) <= 700 and pair in normalized and not COMMAND.search(pair):
                            quote = pair
                if quote in normalized:
                    ranked.append(Hit(source=source, title=version.title, quote=quote, score=score))
    ranked.sort(key=lambda hit: -hit.score)
    if scope == "versions":
        by_version: dict[int, Hit] = {}
        for hit in ranked:
            by_version.setdefault(hit.source.version, hit)
        return list(by_version.values())[:4]
    return ranked[:4]
