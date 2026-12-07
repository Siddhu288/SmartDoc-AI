import io
import re
from threading import Lock

import pypdfium2
from docx import Document
from docx.table import Table

SUPPORTED_TYPES = {"pdf", "docx", "txt"}
CHUNK_SIZE = 3200
CHUNK_OVERLAP = 200
_pdf_lock = Lock()


def extract_pages(data: bytes, file_type: str) -> list[str]:
    """Return the text of a PDF page by page; DOCX and TXT files are returned as a single page."""
    if file_type == "pdf":
        # PDFium cannot process two documents concurrently in one process.
        with _pdf_lock, pypdfium2.PdfDocument(data) as pdf:
            return [page.get_textpage().get_text_bounded() for page in pdf]
    if file_type == "docx":
        lines = []
        for block in Document(io.BytesIO(data)).iter_inner_content():
            if isinstance(block, Table):
                lines.extend(" | ".join(cell.text.strip() for cell in row.cells) for row in block.rows)
            else:
                lines.append(block.text)
        return ["\n".join(lines)]
    return [data.decode("utf-8-sig", errors="replace")]


def clean(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n").replace("\x00", "")
    text = re.sub(r"[ \t\f\v\u00a0]+", " ", text)
    text = re.sub(r" ?\n ?", "\n", text)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def split_into_chunks(pages: list[str], paged: bool) -> list[tuple[str, int | None]]:
    """Split text into overlapping chunks, preferring paragraph and sentence breaks.

    Returns (chunk, page) pairs; page is the 1-based page where the chunk starts, or None if not paged.
    """
    if paged:
        return [(chunk, number) for number, page in enumerate(pages, 1)
                for chunk, _ in split_into_chunks([page], paged=False)]
    text = "\n\n".join(clean(page) for page in pages)

    chunks, start = [], 0
    while start < len(text):
        end = min(start + CHUNK_SIZE, len(text))
        if end < len(text):
            for separator in ("\n\n", "\n", ". ", " "):
                cut = text.rfind(separator, start + CHUNK_SIZE // 2, end)
                if cut != -1:
                    end = cut + len(separator)
                    break
        raw = text[start:end]
        if chunk := raw.strip():
            chunks.append((chunk, None))
        if end >= len(text):
            break
        overlap_start = end - CHUNK_OVERLAP
        space = text.find(" ", overlap_start, end)
        start = space + 1 if space != -1 else overlap_start
    return chunks
