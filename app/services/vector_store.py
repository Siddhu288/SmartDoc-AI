import os
from functools import lru_cache

import chromadb
from chromadb.config import Settings
from chromadb.errors import NotFoundError

CHROMA_PATH = os.getenv("CHROMA_PATH") or os.path.join(os.path.dirname(os.path.dirname(__file__)), "chroma_data")


@lru_cache(maxsize=1)
def get_client() -> chromadb.ClientAPI:
    return chromadb.PersistentClient(path=CHROMA_PATH, settings=Settings(anonymized_telemetry=False))


def _collection(collection_id: str):
    try:
        return get_client().get_collection(collection_id, embedding_function=None)
    except NotFoundError:
        return None


def _passages(documents: list[str], metadatas: list[dict]) -> list[dict]:
    return [{"text": text, **metadata} for text, metadata in zip(documents, metadatas)]


def add_chunks(collection_id: str, ids: list[str], texts: list[str], metadatas: list[dict], embeddings: list[list[float]]) -> None:
    collection = get_client().get_or_create_collection(collection_id, embedding_function=None)
    collection.upsert(ids=ids, documents=texts, metadatas=metadatas, embeddings=embeddings)


def count(collection_id: str) -> int:
    collection = _collection(collection_id)
    return collection.count() if collection else 0


def known_ids(collection_id: str, ids: list[str]) -> set[str]:
    collection = _collection(collection_id)
    return set(collection.get(ids=ids, include=[])["ids"]) if collection else set()


def all_chunks(collection_id: str) -> list[dict]:
    """Every stored chunk, in document order."""
    collection = _collection(collection_id)
    if not collection:
        return []
    rows = collection.get(include=["documents", "metadatas"])
    return sorted(_passages(rows["documents"], rows["metadatas"]), key=lambda passage: (passage["source"], passage["chunk"]))


def search(collection_id: str, query_embedding: list[float], limit: int) -> list[dict]:
    """The chunks closest to the query, most relevant first."""
    collection = _collection(collection_id)
    if not collection:
        return []
    rows = collection.query(query_embeddings=[query_embedding], n_results=limit, include=["documents", "metadatas"])
    return _passages(rows["documents"][0], rows["metadatas"][0])


def delete(collection_id: str) -> None:
    try:
        get_client().delete_collection(collection_id)
    except NotFoundError:
        pass
