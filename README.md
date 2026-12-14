# CramMate — Multilingual Speech-to-Text Lecture Notes Organizer

Turn live classroom recordings and uploaded lecture audio (90+ languages) into **synced clickable transcripts**, **structured study notes**, **active-recall flashcards**, and **semantic `Cmd+K` search** that jumps straight to the exact second a concept was taught.

---

## Architecture

```mermaid
flowchart LR
  UI["Next.js App Router (Vercel)<br/>Wispr Flow Editorial Theme"] -->|Email / Google OAuth| Auth["Supabase Auth"]
  UI -->|Bearer JWT + Audio <= 25MB| API["FastAPI Backend (Render)"]
  API -->|Verify JWT| Auth
  API -->|Upload Audio| Storage["Supabase Storage<br/>(lecture-audio)"]
  API -->|BackgroundTasks| Pipeline["Async AI Pipeline"]
  Pipeline -->|verbose_json timestamps| Groq["Groq Whisper<br/>whisper-large-v3-turbo"]
  Pipeline -->|JSON notes + 768d embeddings| Gemini["Google Gemini<br/>3.5 Flash Lite + embedding-001"]
  Pipeline -->|Segments, Notes, Vectors| DB["Supabase PostgreSQL<br/>pgvector + GIN FTS"]
```

---

## Key Features & Engineering Highlights

- **Non-Blocking Async AI Pipeline:** `POST /api/lectures` validates format + **25 MB** boundary, uploads audio to private Supabase Storage, and returns `202 Accepted` immediately while FastAPI `BackgroundTasks` drives a tracked state machine (`uploaded -> transcribing -> structuring -> indexing -> ready`).
- **Multilingual Transcription (90+ Languages):** Powered by Groq `whisper-large-v3-turbo` with `Auto-detect` or explicit language selection (`en`, `hi`, `es`, `fr`, `de`, `ja`) and segment-level timestamps.
- **Synced Audio-Text Study Workspace:** Clicking any transcript line, key-concept timestamp, bookmark chip, or RAG citation seeks the HTML5 audio player straight to that second while auto-highlighting active segments.
- **Hybrid Semantic + Keyword Search (`Cmd+K`):** Combines `pgvector` HNSW cosine similarity with Postgres `tsvector` GIN full-text ranking via the `hybrid_search_lectures` RPC, deep-linking to `/lectures/[id]?t=<sec>`.
- **Grounded "Ask This Lecture" RAG Q&A:** Embeds the student's question, retrieves top overlapping ~40s transcript chunks, and generates answers strictly cited with clickable `[MM:SS]` timestamps.
- **Active Recall & Export:** Interactive flashcard flip-deck with mastery persistence, editable personal notes, timestamped moment bookmarks, and one-click `.md` export.
- **Wispr Flow Editorial UI:** Warm Cream (`#FFFFEB`), Deep Forest Teal (`#034F46`), Soft Lavender (`#F0D7FF`), Charcoal (`#1A1A1A`) paired with `EB Garamond` and `Figtree`, native `<dialog>` modals, and a live Web Audio API `<canvas>` waveform recorder.

---

## Repository Structure

```text
CramMate/
├── supabase/
│   └── schema.sql            # Tables, RLS policies, pgvector HNSW + GIN indexes, hybrid_search_lectures RPC
├── backend/
│   ├── app/
│   │   ├── main.py           # FastAPI app + CORS
│   │   ├── auth.py           # Supabase JWT verification (HS256 + JWKS)
│   │   ├── schemas.py        # Pydantic v2 models
│   │   ├── routers/          # courses, lectures, search, study
│   │   └── services/         # ai_pipeline.py (Whisper + Gemini + pgvector)
│   ├── scripts/seed_demo.py  # Populates 2 sample lectures + real embeddings
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── app/                  # Landing, Login, Dashboard, Study Workspace
│   ├── components/           # CaptureModal, AudioPlayerBar, SyncedTranscript, NotesPanel, CommandSearchModal
│   ├── lib/                  # Supabase SSR/client helpers & typed API wrapper
│   └── types/
└── render.yaml
```

---

## Local Setup

### 1. Supabase Setup
1. Create a free project on [Supabase](https://supabase.com).
2. Open **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql).
3. Under **Authentication -> Providers**, enable **Email** and **Google** (add `http://localhost:3000/auth/callback` to Redirect URLs).

### 2. Backend (FastAPI)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Fill SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_JWT_SECRET, GROQ_API_KEY, GEMINI_API_KEY

# Optional: seed the 1-click Demo Workspace with 2 sample lectures
python -m scripts.seed_demo

uvicorn app.main:app --reload --port 8000
```
API docs are available at `http://localhost:8000/docs`.

### 3. Frontend (Next.js)
```bash
cd frontend
npm install
cp .env.local.example .env.local
# Fill NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY

npm run dev
```
Open `http://localhost:3000`.

---

## Deployment (Free Tier)

1. **Backend on Render:** Connect this GitHub repo using `render.yaml` (rootDir: `backend`), add your secret environment variables, and set `FRONTEND_URL` to your Vercel domain.
2. **Frontend on Vercel:** Import the same repo with Root Directory set to `frontend`, add `NEXT_PUBLIC_*` env vars pointing `NEXT_PUBLIC_API_URL` to your Render URL.
3. **Supabase OAuth Redirect:** Add `https://<your-vercel-app>.vercel.app/auth/callback` under **Authentication -> URL Configuration -> Redirect URLs**.
