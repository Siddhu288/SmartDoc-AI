# SmartDoc AI 📄🤖

Transform documents into intelligent insights instantly with AI-powered document analysis and Q&A.

## Overview

SmartDoc AI is a full-stack application that leverages advanced AI to help users upload documents (PDFs, Word files, and text), generate automatic summaries, and ask natural language questions to extract key insights from their documents.

## Features

✨ **Core Capabilities:**
- 📂 **Multi-format Support**: Upload PDFs, Word documents (.docx), and text files
- 🤖 **AI Summarization**: Automatically generate concise summaries of documents
- 💬 **Interactive Q&A**: Ask questions about your documents in natural language
- 📊 **Key Points Extraction**: Identify important information automatically
- 🎨 **Dark Mode Support**: Beautiful UI with light and dark theme options
- 📱 **Responsive Design**: Works seamlessly on desktop and mobile devices

## Tech Stack

### Frontend
- **Framework**: React 19.1.1
- **UI Library**: Material-UI (MUI) 7.3.1
- **Styling**: Tailwind CSS 3.3.3
- **Routing**: React Router DOM 7.8.2
- **HTTP Client**: Axios 1.11.0
- **Notifications**: React Hot Toast 2.6.0
- **Build Tool**: Vite 7.1.2

### Backend
- **Framework**: FastAPI (Python)
- **Vector Database**: ChromaDB
- **LLM Integration**: Google Generative AI (Gemini)
- **Document Processing**: pypdfium2, python-docx, UTF-8 text
- **Text Splitting**: Overlapping passages, with PDF page boundaries preserved
- **API Documentation**: Swagger/OpenAPI

## Project Structure

```
app/routers/       Upload and collection lifecycle; Q&A and summaries
app/services/      Document parsing, Gemini calls and Chroma persistence
app/main.py        FastAPI routes and CORS
app/Dockerfile     Python 3.11 deployment image
frontend/src/      React pages, workspace controls and API client
render.yaml        Backend service blueprint
frontend/vercel.json  Frontend SPA routing
```

## Getting Started

### Prerequisites

- **Python 3.11** (or Docker for the backend)
- **Node.js 22.12+** (for the frontend)
- **npm or yarn** (package manager)
- **Google Gemini API Key** (for AI features)

### Backend Setup

1. **Navigate to the backend directory:**
   ```bash
   cd app
   ```

2. **Create a virtual environment:**
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Set up environment variables:**
   Create a `.env` file in the `app/` directory:
   ```env
   GEMINI_API_KEY=your_google_gemini_api_key_here
   ```

5. **Run the FastAPI server:**
   ```bash
   uvicorn main:app --reload --host 0.0.0.0 --port 8000
   ```

   The API will be available at `http://localhost:8000`
   API documentation: `http://localhost:8000/docs`

### Frontend Setup

1. **Navigate to the frontend directory:**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm ci
   ```

3. **Set up environment variables:**
   Create a `.env.local` file in the `frontend/` directory:
   ```env
   VITE_API_URL=http://localhost:8000
   ```

4. **Run the development server:**
   ```bash
   npm run dev
   ```

   The application will be available at `http://localhost:5173`

## Usage

### For Users

1. **Home Page**: Visit the landing page to understand features
2. **Upload Documents**: Click "Upload Documents" to upload files
3. **Chat & Q&A**: Ask questions about your documents in natural language
4. **Summarize**: Click the "Summarize" button to get an overview
5. **Dark Mode**: Toggle dark/light mode using the theme button

### API Endpoints

**POST `/api/v1/upload`**
- Multipart fields: `files` (repeatable) and `collection_id` (a UUID). Reuse the UUID for follow-ups, attachments and summaries. The browser does this automatically.
- Accepts: PDF, DOCX, TXT files
- Returns file metadata, chunk count and server processing time in seconds. Chat also shows browser-observed time to readiness.

**POST `/api/v1/qa`**
- Ask questions about uploaded documents
- Body: `{ "query": "Who approved it?", "collection_id": "93f0cc71-2940-41ce-b6ff-e934ce496e11", "history": [{"role": "user", "content": "What was the Zephyr budget?"}] }`
- Returns a plain-text stream. `X-Sources` maps numbered citations to filenames and PDF pages. History is optional, bounded to four turns, and is not evidence.

**POST `/api/v1/summarize`**
- Generate a summary of all uploaded documents
- Body: `{ "collection_id": "93f0cc71-2940-41ce-b6ff-e934ce496e11" }`
- Returns: Streaming text response

**DELETE `/api/v1/collections/{collection_id}`**
- Delete this chat's indexed documents. Returns `204`.

## Key Technologies Explained

### RAG (Retrieval-Augmented Generation)
The backend uses RAG to combine document embeddings with LLM capabilities:
1. Documents are split into chunks
2. Chunks are embedded using Google's Gemini embedding model
3. Embeddings are stored in ChromaDB (vector database)
4. When users ask questions, relevant chunks are retrieved
5. The LLM generates answers based on retrieved context

### ChromaDB
A lightweight vector database that stores document embeddings and enables semantic search for relevant document sections.

### Google Generative AI (Gemini)
Powers both embeddings and text generation:
- **gemini-3.5-flash-lite**: Default generation model. Up to five chunks fit directly in the answer prompt. Larger collections retrieve the five nearest passages; if query embedding is rate-limited, the server ranks keyword matches from that collection instead.
- **gemini-embedding-2**: Separate 768-dimensional vectors for document passages and questions. Re-upload old documents when migrating from the previous embedding model.

## Environment Variables

### Backend (.env)
```env
GEMINI_API_KEY=your_google_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

Only the key is required. Set it on the backend, never in a `VITE_` variable. If Google reports `API_KEY_INVALID`, replace the key in the backend environment and restart or redeploy. A `429` indicates a project quota or rate limit, not a document parsing error. Check [Google's model list](https://aistudio.google.com/docs/models) when overriding models. The Render free service can also take time to wake up before the first response.

### Frontend (.env.local)
```env
VITE_API_URL=http://localhost:8000  # Local development
VITE_API_URL=https://your-backend-url.com  # Production
```

## Deployment

### Backend (Render)
The blueprint uses the Docker runtime with `app` as its root. Keep the Dockerfile and `.dockerignore`; the latter excludes local secrets and vector data. Set `GEMINI_API_KEY` in Render. The container uses Render's `PORT` and exposes `/health`. On the free plan, its local Chroma data is ephemeral: upload again after the instance loses its filesystem. For durable storage set `CHROMA_PATH` to a mounted persistent disk on a supported plan.

### Frontend (Vercel)
1. Push code to GitHub
2. Connect frontend folder to Vercel/Netlify
3. Set `VITE_API_URL` environment variable
4. Deploy

Use the Vite preset, build command `npm run build` and output directory `dist`. Deploy the frontend and backend changes together: the old `collection_name` contract is not compatible with this version. Docker is not used by Vercel.

## File Upload Limits

- **Maximum file size**: 20 MiB per file; up to five files per upload and 600 chunks per collection
- **Supported formats**: PDF, DOCX, TXT
- **Concurrent uploads**: Multiple files supported

## Performance Optimization

- **Chunk size**: Up to 3,200 characters with up to 200 characters of overlap. PDF chunks stay on one page. Duplicate chunks in the same collection do not incur another embedding request.
- **Streaming responses**: Real-time streaming for summarization
- **Lazy loading**: Components load on demand
- **Measured upload-to-ready** (synthetic files, localhost backend, real Gemini, one run): TXT 5 KiB / 2.56 s; DOCX 37 KiB / 1.72 s; PDF 10 pages, 9 KiB / 1.02 s; PDF 50 pages, 42 KiB / 2.34 s. Extracted text, quota windows, bandwidth and Render cold starts matter more than compressed file size; these are not production guarantees.

## Known Limitations

- Each new upload session gets a new collection. End Chat deletes that collection. A UUID is a bearer identifier, not authentication.
- ⚠️ No user authentication (single-session usage)
- ⚠️ Document size affects processing time
- ⚠️ Requires active Google Gemini API subscription

## Security Considerations

- 🔒 API keys stored in environment variables
- 🔒 CORS configured for specified domains
- ⚠️ No authentication/authorization implemented
- ⚠️ Consider adding rate limiting for production

## Troubleshooting

### Files not uploading?
- Check backend is running on port 8000
- Verify `VITE_API_URL` points to correct backend
- Check browser console for error messages

### API returning 500 errors?
- Verify `GEMINI_API_KEY` is set correctly
- Check ChromaDB directory permissions
- Review backend logs for detailed errors

### Summarization very slow?
- Large documents take longer to process
- Consider uploading smaller files
- Check API quota limits

## Contributing

Contributions are welcome! Please follow these steps:
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

MIT License - feel free to use this project for personal and commercial purposes.

## Support

For issues, questions, or suggestions:
- Open an issue on GitHub
- Check existing documentation
- Review error messages in browser/server logs

## Future Enhancements

🚀 Planned features:
- User authentication and multi-user support
- Document sharing and collaboration
- Advanced search and filtering
- Export summaries to PDF/Word
- Multi-language support
- Custom AI model selection
- Document annotations and highlighting

---

**Built using React, FastAPI, and Google Gemini**