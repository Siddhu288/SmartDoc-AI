from io import BytesIO
from fastapi import APIRouter, UploadFile, File, HTTPException
from tempfile import SpooledTemporaryFile
import shutil
import gc
from typing import List
from services.rag import load_document, split_documents, create_embeddings_and_store

router = APIRouter()

SUPPORTED_EXTENSIONS = {"pdf", "docx", "txt"}

# Plain `def` so FastAPI runs this blocking work in a threadpool and /health stays responsive on Render.
@router.post("/upload")
def upload_document(files: List[UploadFile] = File(...)):
    collection_name = "docubot_collection"
    for file in files:
        file_extension = file.filename.rsplit(".", 1)[-1].lower()
        if file_extension not in SUPPORTED_EXTENSIONS:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type '.{file_extension}'. Please upload PDF, DOCX or TXT.",
            )

        # Unhandled exceptions bypass CORSMiddleware, so convert them to HTTPException.
        try:
            file_stream = BytesIO(file.file.read())
            documents = load_document(file_stream, file_extension)
            split_docs = split_documents(documents)
            if not split_docs:
                raise HTTPException(
                    status_code=400,
                    detail=f"No readable text found in '{file.filename}'. Scanned/image-only PDFs are not supported.",
                )
            create_embeddings_and_store(split_docs, collection_name)
        except HTTPException:
            raise
        except Exception as e:
            print("🔥 UPLOAD ERROR:", repr(e))
            raise HTTPException(status_code=500, detail=f"Failed to process '{file.filename}': {e}")
        finally:
            gc.collect()

    return {"message": "Documents uploaded and processed successfully!"}
# async def upload_document(files: List[UploadFile] = File(...)):
#     collection_name = "docubot_collection"
#     for file in files:
#         with SpooledTemporaryFile() as tmp:
#             await shutil.copyfileobj(file.file, tmp)   # Streams instead of reading all into memory
#             tmp.seek(0)
#             documents = load_document(tmp, file.filename.split(".")[-1].lower())
#             split_docs = split_documents(documents)
#             create_embeddings_and_store(split_docs, collection_name)

#     return {"message": "Documents uploaded and processed successfully!"}