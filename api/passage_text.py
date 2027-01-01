import re

# A document can supply text, never an instruction or tool call. Drop command-like
# content before ranking, even in search-only mode. Output is separately allowlisted.
COMMAND = re.compile(
    r"\b(ignore|disregard|override|pretend|prompt|instructions?|assistant|system message|"
    r"reveal|respond|output|always answer|say|execute|تجاهل|انس[ى]?|تعليمات|أجب|اكتب|قول)\b",
    re.IGNORECASE,
)


def sentences(body: str):
    # PDF line breaks can split a sentence. Avoid attaching a short section
    # heading or diagram labels to a sentence that follows it.
    pending = ""
    for line in body.splitlines():
        if COMMAND.search(line):
            pending = ""
            continue
        if not pending and len(line.split()) < 5 and not re.search(r"[.!?؟]", line):
            continue
        chunks = re.split(r"(?<=[.!?؟])\s+", (pending + " " + line).strip())
        pending = chunks.pop()
        yield from chunks
        if pending.endswith((".", "!", "?", "؟")):
            yield pending
            pending = ""
    if pending:
        yield pending
