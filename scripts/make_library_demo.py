"""Generate the team-authored PDF fixture from examples/demo.json."""

import json
from pathlib import Path

from reportlab.lib.colors import HexColor, white
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase.pdfdoc import PDFPageLabel
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import Paragraph

ROOT = Path(__file__).resolve().parents[1]
WIDTH, HEIGHT = 640, 532


def draw_cycle(pdf: Canvas) -> None:
    pdf.setFillColor(HexColor("#eff5f5"))
    pdf.roundRect(42, 76, 556, 169, 12, stroke=0, fill=1)
    pdf.setStrokeColor(HexColor("#117972"))
    pdf.setLineWidth(2.5)
    pdf.bezier(161, 191, 260, 231, 380, 231, 479, 191)
    pdf.bezier(479, 129, 380, 89, 260, 89, 161, 129)
    pdf.setFillColor(HexColor("#117972"))
    for points in [((482, 189), (466, 189), (472, 202)), ((158, 131), (174, 131), (168, 118))]:
        arrow = pdf.beginPath()
        arrow.moveTo(*points[0])
        arrow.lineTo(*points[1])
        arrow.lineTo(*points[2])
        arrow.close()
        pdf.drawPath(arrow, stroke=0, fill=1)
    for x, letter, resource in [(136, "A", "printer"), (504, "B", "scanner")]:
        pdf.setFillColor(HexColor("#134553"))
        pdf.circle(x, 160, 35, stroke=0, fill=1)
        pdf.setFillColor(white)
        pdf.setFont("Helvetica-Bold", 21)
        pdf.drawCentredString(x, 153, letter)
        pdf.setFillColor(HexColor("#405973"))
        pdf.setFont("Helvetica", 12)
        pdf.drawCentredString(x, 102, f"Holds {resource}")
    pdf.setFillColor(HexColor("#134553"))
    pdf.setFont("Helvetica-Bold", 13)
    pdf.drawCentredString(320, 191, "Waits for scanner")
    pdf.drawCentredString(320, 119, "Waits for printer")


def main() -> None:
    source = json.loads((ROOT / "examples/demo.json").read_text(encoding="utf-8"))["source"]
    path = ROOT / "examples/p03-circular-wait.pdf"
    pdf = Canvas(str(path), pagesize=(WIDTH, HEIGHT), invariant=True)
    pdf.setAuthor("UniHub Team")
    pdf.setTitle(source["title"])
    pdf.setSubject(source["attribution"])
    pdf.addPageLabel(0, style=PDFPageLabel.ARABIC, start=1)
    pdf.bookmarkPage("resources")
    pdf.addOutlineEntry("Resources", "resources")
    for entry, title in zip(
        source["pages"], ("Holding and requesting", "A circular wait"), strict=True
    ):
        number = entry["page"]
        pdf.bookmarkPage(entry["passageId"])
        topic_key = entry["passageId"] + "-topic"
        pdf.bookmarkPage(topic_key)
        pdf.addOutlineEntry(
            "Resource ownership" if number == 1 else "Circular wait", topic_key, level=1
        )
        pdf.addOutlineEntry(title, entry["passageId"], level=2)
        pdf.setFillColor(HexColor("#006d66"))
        pdf.setFont("Helvetica-Bold", 12)
        pdf.drawString(42, 485, "UNIHUB   /   OPERATING SYSTEMS")
        pdf.drawRightString(598, 485, f"{number:02}")
        pdf.setStrokeColor(HexColor("#c9d7df"))
        pdf.line(42, 464, 598, 464)
        pdf.setFillColor(HexColor("#13283c"))
        pdf.setFont("Times-Bold", 41)
        pdf.drawString(42, 403, title)
        style = ParagraphStyle(
            "body", fontName="Times-Roman", fontSize=21, leading=35, textColor=HexColor("#13283c")
        )
        paragraph = Paragraph(entry["text"], style)
        _, height = paragraph.wrap(556, HEIGHT)
        paragraph.drawOn(pdf, 42, 382 - height)
        if number == 2:
            draw_cycle(pdf)
        pdf.setFillColor(HexColor("#405973"))
        pdf.setFont("Helvetica", 12)
        pdf.drawString(42, 36, "UniHub Team | Synthetic example | No university affiliation")
        pdf.drawRightString(598, 36, f"Page {number} of {len(source['pages'])}")
        pdf.showPage()
    pdf.save()


if __name__ == "__main__":
    main()
