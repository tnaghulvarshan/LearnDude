# 🎓 LearnDude — Multi-Provider RAG Educational Platform

**LearnDude** is a full-stack, AI-powered adaptive learning platform implementing **Retrieval-Augmented Generation (RAG)** over student-uploaded educational documents.

LearnDude uses a clean **Multi-Provider AI Architecture**:
* 🧠 **Embeddings**: **Hugging Face / BAAI BGE** (`BAAI/bge-large-en-v1.5`, 1024-dimensional dense vectors)
* 🗄️ **Vector Database**: **Pinecone Vector DB** (`rag-index`, 1024-D cosine metric) + MongoDB
* 💬 **RAG AI Tutor & Quizzes**: **xAI Grok / Groq** (`openai/gpt-oss-120b` / `grok-2-latest`)
* 📖 **Summary & Notes**: **Google Gemini** (`gemini-2.5-flash`)

---

## 🏗️ Multi-Provider AI Architecture

```text
                                  LEARNDUDE PLATFORM
                                           │
         ┌─────────────────────────────────┼─────────────────────────────────┐
         │                                 │                                 │
         ▼                                 ▼                                 ▼
   Hugging Face / BGE               xAI / Grok                     Google Gemini
  (BAAI/bge-large-en-v1.5)       (openai/gpt-oss-120b / grok-2)      (gemini-2.5-flash)
         │                                 │                                 │
   • Document Embeddings             • Grounded RAG Chat               • PDF Extraction
   • Student Query Vectors           • Topic MCQ Quiz Generation       • Structured Cheat Sheets
   • 1024-Dimensional Vectors        • Usage Telemetry Logging         • Summary & Keywords
         │                                 │
         ▼                                 │
   Pinecone Vector DB                      │
   (rag-index / 1024-D)                    │
   + MongoDB DocumentChunk Store           │
         │                                 │
         └────────────────► Top-5 Chunks ──┘
```

---

## 🚀 Quick Start & Running

### 1. Start Backend (Terminal 1)
```powershell
cd "d:\genai projects\LearnDude\backend"
npm start
```
*(Server runs on `http://localhost:5000`)*

### 2. Start Frontend (Terminal 2)
```powershell
cd "d:\genai projects\LearnDude\frontend"
npm start
```
*(React app runs on `http://localhost:3000`)*

### 3. Run RAG Verification Test Suite
```powershell
cd "d:\genai projects\LearnDude\backend"
node test-rag.js
```

---

## 📡 API Endpoints Reference

### Authentication
- `POST /api/auth/signup` — Register a student account
- `POST /api/auth/login` — Authenticate & receive JWT
- `GET /api/auth/me` — Current user profile

### Documents
- `GET /api/docs` — List all user documents
- `POST /api/docs/upload` — Upload PDF, extract notes, generate BGE embeddings & index in Pinecone
- `GET /api/docs/:id` — View notes and cheat sheet
- `DELETE /api/docs/:id` — Cascade delete document, vector chunks, and conversation history

### RAG AI Tutor & Quizzes
- `POST /api/docs/:id/ask` — Ask question grounded in document context (Grok response + source citations)
- `GET /api/docs/:id/conversation` — Fetch multi-turn chat history
- `DELETE /api/docs/:id/conversation` — Clear conversation history
- `POST /api/docs/:id/reindex` — Re-chunk (~450 tokens) and regenerate 1024-D BGE embeddings in Pinecone
- `POST /api/docs/:id/quiz/targeted` — Generate custom topic/difficulty MCQs using Grok
- `GET /api/rag/telemetry` — View AI usage token and latency telemetry
