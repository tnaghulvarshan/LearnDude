# 🧠 LearnDude Multi-Provider RAG Architecture & Deep-Dive Guide

Welcome to the **LearnDude Multi-Provider Retrieval-Augmented Generation (RAG)** technical reference and architectural guide. This document explains the complete theory, math, data structures, and multi-provider design behind LearnDude's AI Tutor platform.

---

## 1. Multi-Provider System Architecture

LearnDude implements a resilient, multi-provider AI architecture separating embedding generation, vector indexing, grounded chat generation, and structured note summaries:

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

## 2. End-to-End RAG Request Flow

```text
[ Student Asks: "What causes a page fault?" ]
                     │
                     ▼
[ 1. Hugging Face BGE Embedding Engine ]
  └── Model: BAAI/bge-large-en-v1.5
  └── Generates: 1024-Dimensional Query Vector
                     │
                     ▼
[ 2. Pinecone Vector DB & MongoDB Retrieval ]
  └── Namespace / Metadata Filter: { userId, documentId }
  └── Computes Cosine Metric Similarity across 1024-D Vectors
  └── Returns Top-5 Chunks with Page & Section Attribution
                     │
                     ▼
[ 3. Context Builder & Anti-Hallucination Guardrails ]
  └── Assembles Reference Context with [Page X - Section Y] headers
  └── Enforces untrusted data isolation (Prompt Injection Defense)
                     │
                     ▼
[ 4. xAI Grok / Groq Generation Layer ]
  └── Generates grounded student explanation (No Web Search)
  └── Telemetry records input/output tokens and latency
                     │
                     ▼
[ 5. React Frontend: Ask LearnDude ]
  └── Grounded response displayed with interactive Source Citation Cards
```

---

## 3. Mathematical Foundations: Embeddings & Vector Search

### A. BAAI BGE Embeddings
- **Model**: `BAAI/bge-large-en-v1.5` (or `BAAI/bge-m3`).
- **Dense Vector**: $\vec{v} \in \mathbb{R}^{1024}$.
- **Properties**: Captures deep conceptual semantics across technical terminology, algorithms, and academic concepts.

### B. Cosine Metric Formula
To determine relevance between query vector $\vec{Q}$ and document chunk vector $\vec{D}$:

$$\text{Cosine Similarity}(\vec{Q}, \vec{D}) = \frac{\vec{Q} \cdot \vec{D}}{\|\vec{Q}\| \|\vec{D}\|} = \frac{\sum_{i=1}^{1024} Q_i D_i}{\sqrt{\sum_{i=1}^{1024} Q_i^2} \sqrt{\sum_{i=1}^{1024} D_i^2}}$$

- **1.0**: Identical semantic meaning.
- **0.0**: Completely unrelated topics.
- **$\ge 0.30$**: Configured relevance threshold for educational retrieval in LearnDude.

---

## 4. Multi-Tenant Isolation & Migration Safety

1. **Strict User & Document Boundaries**:
   - Pinecone metadata filters and MongoDB compound indexes `{ userId: 1, documentId: 1 }` guarantee a user can **never** retrieve another user's vector embeddings.
2. **Version Tagging**:
   - Chunks are stored with `embeddingProvider: "huggingface"`, `embeddingModel: "BAAI/bge-large-en-v1.5"`, `embeddingDimensions: 1024`, and `embeddingVersion: "v2-bge"`.
3. **Safe Re-indexing**:
   - If an old document has legacy vectors (e.g., 3072-D from Gemini), the system detects the dimension mismatch and safely re-indexes the document cleanly without duplicate chunks.
