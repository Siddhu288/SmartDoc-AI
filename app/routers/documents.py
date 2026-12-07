import hashlib
import logging
import time
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile

from services import documents, gemini, vector_store

router = APIRouter()
logger = logging.getLogger("smartdoc.upload")

MAX_FILES = 5
MAX_FILE_BYTES = 20 * 1024 * 1024
MAX_CHUNKS = 600


def _read_chunks(upload: UploadFile) -> tuple[str, list[tuple[str, int | None]], int]:
    name = upload.filename or "document"
    file_type = name.rsplit(".", 1)[-1].lower() if "." in name else ""
    if file_type not in documents.SUPPORTED_TYPES:
        raise HTTPException(415, f"'{name}' isn't supported. Upload PDF, DOCX or TXT files.")
    data = upload.file.read(MAX_FILE_BYTES + 1)
    if len(data) > MAX_FILE_BYTES:
        raise HTTPException(413, f"'{name}' is larger than {MAX_FILE_BYTES // (1024 * 1024)} MB.")
    try:
        pages = documents.extract_pages(data, file_type)
    except Exception as error:
        logger.warning("Couldn't parse %s: %r", name, error)
        raise HTTPException(422, f"'{name}' couldn't be read. Check that it isn't damaged or password-protected.") from None
    chunks = documents.split_into_chunks(pages, paged=file_type == "pdf")
    if not chunks:
        raise HTTPException(422, f"No text found in '{name}'. Scanned or image-only PDFs aren't supported.")
    file_id = hashlib.sha256(data).hexdigest()[:16]
    return file_id, chunks, len(pages)


@router.post("/upload")
def upload_documents(collection_id: Annotated[UUID, Form()], files: Annotated[list[UploadFile], File()]):
    """Ingest: read each file, split it into chunks, embed the chunks and store them in the chat's collection."""
    if len(files) > MAX_FILES:
        raise HTTPException(413, f"Upload up to {MAX_FILES} files at a time.")
    started = time.perf_counter()
    ids, texts, metadatas, indexed = [], [], [], []
    seen = set()
    for upload in files:
        file_id, chunks, page_count = _read_chunks(upload)
        if file_id in seen:
            continue
        seen.add(file_id)
        name = upload.filename or "document"
        for index, (text, page) in enumerate(chunks):
            ids.append(f"{file_id}-{index}")
            texts.append(text)
            metadatas.append({"source": name, "chunk": index} | ({"page": page} if page else {}))
        indexed.append({"name": name, "pages": page_count, "chunks": len(chunks)})
    if len(texts) > MAX_CHUNKS:
        raise HTTPException(413, "These documents are too long for one chat. Upload fewer or shorter files.")

    parsed = time.perf_counter()
    existing = vector_store.known_ids(str(collection_id), ids)
    new = [(key, text, meta) for key, text, meta in zip(ids, texts, metadatas) if key not in existing]
    if len(new) + vector_store.count(str(collection_id)) > MAX_CHUNKS:
        raise HTTPException(413, "This chat is full. Start a new chat for these documents.")
    embeddings = gemini.embed_documents([(meta["source"], text) for _, text, meta in new]) if new else []
    embedded = time.perf_counter()
    if new:
        new_ids, new_texts, new_meta = zip(*new)
        vector_store.add_chunks(str(collection_id), list(new_ids), list(new_texts), list(new_meta), embeddings)
    finished = time.perf_counter()
    logger.info("Indexed %d chunks from %d file(s): parse %.2fs, embed %.2fs, store %.2fs",
                len(texts), len(files), parsed - started, embedded - parsed, finished - embedded)
    return {"files": indexed, "chunks": len(texts), "seconds": round(finished - started, 2)}


@router.delete("/collections/{collection_id}", status_code=204)
def delete_collection(collection_id: UUID):
    vector_store.delete(str(collection_id))
    return Response(status_code=204)
