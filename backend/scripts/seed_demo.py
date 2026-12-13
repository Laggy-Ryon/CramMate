"""Idempotent demo seeder for CramMate.

Run from backend/:
    python -m scripts.seed_demo
"""

import io
import math
import struct
import sys
import wave
from pathlib import Path
from uuid import uuid4

# Ensure `app` package resolves when invoked from backend/
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import get_settings
from app.db import get_supabase
from app.services.ai_pipeline import build_overlapping_chunks, embed_texts


def _build_demo_wav(duration_sec: int = 90, sample_rate: int = 8000) -> bytes:
    """Create a tiny valid WAV stream so the synced audio player scrubs smoothly."""
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        total_frames = duration_sec * sample_rate
        # Soft low-volume ambient chime every 15s, silent elsewhere
        frames = bytearray()
        for i in range(total_frames):
            sec = i / sample_rate
            if sec % 15 < 0.25:
                val = int(1200 * math.sin(2 * math.pi * 440 * sec))
            else:
                val = 0
            frames.extend(struct.pack("<h", val))
        wf.writeframes(bytes(frames))
    return buf.getvalue()


def _ensure_demo_user(email: str, password: str) -> str:
    supabase = get_supabase()
    users_res = supabase.auth.admin.list_users()
    users = getattr(users_res, "users", None) or users_res
    for user in users:
        if getattr(user, "email", None) == email:
            return str(user.id)

    created = supabase.auth.admin.create_user(
        {
            "email": email,
            "password": password,
            "email_confirm": True,
        }
    )
    return str(created.user.id)


SAMPLE_LECTURES = [
    {
        "course": {"title": "Operating Systems", "code": "CS201", "color": "#034F46"},
        "title": "Deadlocks & Banker's Algorithm",
        "language": "en",
        "duration_sec": 90.0,
        "segments": [
            (0.0, 14.0, "Welcome back everyone. Today we are diving into deadlocks, one of the classic concurrency failure modes in operating systems."),
            (14.0, 30.0, "A deadlock happens when a set of processes are blocked because each process holds a resource and waits for another resource held by someone else."),
            (30.0, 48.0, "Coffman identified four necessary conditions: mutual exclusion, hold and wait, no preemption, and circular wait. Break any one and deadlock cannot occur."),
            (48.0, 68.0, "For example, if we assign a strict global ordering to all locks and require threads to acquire locks in increasing order, circular wait becomes mathematically impossible."),
            (68.0, 90.0, "Finally, Banker's algorithm handles deadlock avoidance by checking whether granting a request leaves the system in a safe execution sequence using Need equals Max minus Allocation."),
        ],
        "structured_notes": {
            "summary": "This lecture introduces deadlocks in concurrent operating systems, breaks down the four Coffman conditions required for a deadlock to occur, and contrasts deadlock prevention via resource ordering with deadlock avoidance using Banker's algorithm.",
            "key_concepts": [
                {
                    "title": "Four Coffman Conditions",
                    "explanation": "Mutual exclusion, hold and wait, no preemption, and circular wait must all hold simultaneously for deadlock.",
                    "timestamp_sec": 30.0,
                },
                {
                    "title": "Breaking Circular Wait",
                    "explanation": "Enforcing a global lock acquisition hierarchy eliminates cycles in the resource allocation graph.",
                    "timestamp_sec": 48.0,
                },
                {
                    "title": "Banker's Safety Check",
                    "explanation": "Simulates resource allocation using Need = Max - Allocation to verify a safe state exists.",
                    "timestamp_sec": 68.0,
                },
            ],
            "definitions": [
                {"term": "Deadlock", "definition": "A state where two or more processes wait indefinitely for resources held by each other."},
                {"term": "Safe State", "definition": "A system state in which at least one execution sequence allows every process to finish without deadlock."},
            ],
            "viva_questions": [
                {
                    "question": "Which Coffman condition is easiest to prevent in practical systems?",
                    "answer": "Circular wait, by imposing a strict total ordering on resource/lock acquisition.",
                },
                {
                    "question": "What is the Need matrix formula in Banker's algorithm?",
                    "answer": "Need[i][j] = Max[i][j] - Allocation[i][j].",
                },
            ],
        },
        "flashcards": [
            ("What are the 4 Coffman conditions for deadlock?", "Mutual Exclusion, Hold & Wait, No Preemption, Circular Wait."),
            ("How do you prevent Circular Wait?", "Impose a strict global ordering on all locks/resources."),
            ("What does Banker's algorithm compute before granting a request?", "Whether the resulting state remains a safe state with a valid finish sequence."),
        ],
        "bookmarks": [(30.0, "Coffman Conditions"), (68.0, "Banker's Formula")],
    },
    {
        "course": {"title": "Database Management Systems", "code": "CS204", "color": "#034F46"},
        "title": "B+ Trees & Hybrid Vector Indexing",
        "language": "en",
        "duration_sec": 90.0,
        "segments": [
            (0.0, 16.0, "Let us understand why relational databases rely on B+ trees instead of standard binary search trees for disk-backed indexes."),
            (16.0, 35.0, "Each B+ tree node matches a disk page size, giving a huge branching factor so millions of rows fit in just three or four tree levels."),
            (35.0, 56.0, "Unlike B-trees, B+ trees store all actual record pointers in the leaf nodes and link those leaves together in a doubly linked list for fast range scans."),
            (56.0, 75.0, "Now, when you search by meaning rather than exact keywords, databases add HNSW vector indexes like pgvector alongside inverted GIN full-text indexes."),
            (75.0, 90.0, "Combining both gives hybrid search: exact term matching plus semantic cosine similarity."),
        ],
        "structured_notes": {
            "summary": "Explains why B+ trees dominate disk-based relational indexing through high fanout and linked leaf pages, and introduces modern hybrid search combining GIN full-text indexes with HNSW pgvector similarity.",
            "key_concepts": [
                {
                    "title": "Page-Aligned High Fanout",
                    "explanation": "Matching node size to disk blocks keeps B+ tree height at 3-4 levels even at millions of records.",
                    "timestamp_sec": 16.0,
                },
                {
                    "title": "Linked Leaf Range Scans",
                    "explanation": "All row pointers live in leaf nodes connected sequentially, making BETWEEN queries fast.",
                    "timestamp_sec": 35.0,
                },
                {
                    "title": "Hybrid Search Architecture",
                    "explanation": "Pairs HNSW vector cosine similarity with GIN keyword ranking for accurate recall.",
                    "timestamp_sec": 56.0,
                },
            ],
            "definitions": [
                {"term": "B+ Tree", "definition": "A balanced n-ary search tree storing data pointers exclusively at linked leaf nodes."},
                {"term": "HNSW", "definition": "Hierarchical Navigable Small World graph used for fast approximate nearest-neighbor vector search."},
            ],
            "viva_questions": [
                {
                    "question": "Why are B+ trees preferred over B-trees for range queries?",
                    "answer": "Leaf nodes in a B+ tree are linked sequentially and hold all keys, avoiding repeated tree traversals.",
                },
            ],
        },
        "flashcards": [
            ("Where are record pointers stored in a B+ tree?", "Exclusively in the leaf nodes, which are linked together."),
            ("What two indexes power hybrid search in Postgres?", "GIN (for full-text keywords) and HNSW/IVFFlat (for pgvector embeddings)."),
        ],
        "bookmarks": [(35.0, "Linked Leaf Nodes"), (56.0, "pgvector + GIN")],
    },
]


def main() -> None:
    settings = get_settings()
    if not settings.demo_user_email or not settings.demo_user_password:
        raise RuntimeError("Set DEMO_USER_EMAIL and DEMO_USER_PASSWORD in backend/.env")

    supabase = get_supabase()
    user_id = _ensure_demo_user(settings.demo_user_email, settings.demo_user_password)
    print(f"Demo user ready: {settings.demo_user_email} ({user_id})")

    existing_lectures = (
        supabase.table("lectures")
        .select("title")
        .eq("user_id", user_id)
        .execute()
        .data
        or []
    )
    existing_titles = {row["title"] for row in existing_lectures}

    existing_courses = (
        supabase.table("courses")
        .select("id, title")
        .eq("user_id", user_id)
        .execute()
        .data
        or []
    )
    course_by_title = {c["title"]: c["id"] for c in existing_courses}

    wav_bytes = _build_demo_wav(duration_sec=90)

    for item in SAMPLE_LECTURES:
        if item["title"] in existing_titles:
            print(f"Skipping existing demo lecture: {item['title']}")
            continue

        c_title = item["course"]["title"]
        if c_title not in course_by_title:
            c_res = (
                supabase.table("courses")
                .insert({"user_id": user_id, **item["course"]})
                .execute()
            )
            course_by_title[c_title] = c_res.data[0]["id"]

        course_id = course_by_title[c_title]
        lecture_id = str(uuid4())
        audio_path = f"{user_id}/{lecture_id}_demo.wav"

        supabase.storage.from_("lecture-audio").upload(
            path=audio_path,
            file=wav_bytes,
            file_options={"content-type": "audio/wav", "upsert": "true"},
        )

        supabase.table("lectures").insert(
            {
                "id": lecture_id,
                "user_id": user_id,
                "course_id": course_id,
                "title": item["title"],
                "language": item["language"],
                "audio_path": audio_path,
                "duration_sec": item["duration_sec"],
                "file_size_bytes": len(wav_bytes),
                "status": "ready",
                "structured_notes": item["structured_notes"],
                "custom_notes": "Focus on edge cases and formulas before the mid-sem!",
            }
        ).execute()

        seg_rows = [
            {
                "lecture_id": lecture_id,
                "seq_index": idx,
                "start_sec": start,
                "end_sec": end,
                "text": text,
            }
            for idx, (start, end, text) in enumerate(item["segments"])
        ]
        supabase.table("transcript_segments").insert(seg_rows).execute()

        chunks = build_overlapping_chunks(seg_rows)
        embeddings = embed_texts([c["content"] for c in chunks])
        supabase.table("lecture_chunks").insert(
            [
                {
                    "lecture_id": lecture_id,
                    "user_id": user_id,
                    "start_sec": ch["start_sec"],
                    "end_sec": ch["end_sec"],
                    "content": ch["content"],
                    "embedding": emb,
                }
                for ch, emb in zip(chunks, embeddings)
            ]
        ).execute()

        supabase.table("flashcards").insert(
            [
                {
                    "lecture_id": lecture_id,
                    "user_id": user_id,
                    "front": front,
                    "back": back,
                }
                for front, back in item["flashcards"]
            ]
        ).execute()

        supabase.table("bookmarks").insert(
            [
                {
                    "lecture_id": lecture_id,
                    "user_id": user_id,
                    "timestamp_sec": ts,
                    "label": label,
                }
                for ts, label in item["bookmarks"]
            ]
        ).execute()

        print(f"Seeded demo lecture: {item['title']}")

    print("Demo seeding complete!")


if __name__ == "__main__":
    main()
