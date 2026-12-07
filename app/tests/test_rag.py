import io
import unittest
from unittest.mock import patch
from uuid import uuid4

from fastapi import HTTPException, UploadFile

from routers import chat, documents
from services.documents import split_into_chunks


class DocumentChatTests(unittest.TestCase):
    def test_pdf_passages_never_cross_page_boundaries(self):
        chunks = split_into_chunks(["first " * 1000, "second"], paged=True)
        self.assertTrue(all(len(text) <= 3200 and page == 1 for text, page in chunks[:-1]))
        self.assertEqual(chunks[-1], ("second", 2))

    def test_duplicate_upload_skips_gemini_and_storage(self):
        file = UploadFile(io.BytesIO(b"Atlas is due Friday."), filename="atlas.txt")
        with patch.object(documents.vector_store, 'known_ids', side_effect=lambda _, ids: set(ids)), \
             patch.object(documents.vector_store, 'count', return_value=1), \
             patch.object(documents.gemini, 'embed_documents') as embed, \
             patch.object(documents.vector_store, 'add_chunks') as store:
            documents.upload_documents(uuid4(), [file])
            embed.assert_not_called()
            store.assert_not_called()

    def test_rate_limited_search_is_scoped_and_can_abstain(self):
        collection = str(uuid4())
        rows = [{'text': 'Zephyr funding was approved.', 'source': 'notes.txt'}]
        with patch.object(chat.vector_store, 'count', return_value=6), \
             patch.object(chat.gemini, 'embed_query', side_effect=HTTPException(429)), \
             patch.object(chat.vector_store, 'all_chunks', return_value=rows) as read:
            self.assertEqual(chat._retrieve(collection, 'Zephyr funding?'), rows)
            answer = chat.answer_question(chat.QuestionRequest(collection_id=collection, query='What is astronomy?'))
            self.assertEqual(answer.body.decode(), chat.NOT_IN_DOCUMENT)
            read.assert_called_with(collection)

    def test_long_summary_covers_every_section(self):
        rows = [{'source': 'report', 'text': label * 20} for label in ('first', 'middle', 'last')]
        with patch.object(chat.vector_store, 'all_chunks', return_value=rows), \
             patch.object(chat, 'SUMMARY_BYTE_BUDGET', 64), \
             patch.object(chat.gemini, 'summarize_section', side_effect=lambda text: text) as condense, \
             patch.object(chat.gemini, 'stream_reply', side_effect=lambda _, text: text):
            prompt = chat.summarize_documents(chat.SummaryRequest(collection_id=uuid4()))
        self.assertEqual(condense.call_count, len(rows))
        for row in rows:
            self.assertIn(row['text'], prompt)