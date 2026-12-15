"""
HTTP API for the Next.js frontend.

Run from the project root (same folder as main.py):
    uvicorn api:app --reload --port 8000

It reuses the existing pipeline in core/ and utils/, but runs each step
separately so the UI can show live progress. Each meeting gets its own Chroma
collection, so chatting with one meeting never pulls context from another,
and results are saved to data/meetings/ so they survive a restart.
"""

from dotenv import load_dotenv

load_dotenv()  # must run before core/ imports read env vars

import json
import os
import shutil
import threading
import uuid
import wave
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from langchain_chroma import Chroma
from langchain_core.documents import Document
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.runnables import RunnableLambda, RunnablePassthrough
from langchain_text_splitters import RecursiveCharacterTextSplitter

from core.extractor import extract_action_items, extract_key_decisions, extract_questions
from core.rag_engine import format_docs, get_llm
from core.summarize import generate_title, summarize
from core.transcriber import WHISPER_MODEL, transcribe_chunk
from core.vector_store import CHROMA_DIR, get_embeddings, get_retriever
from utils.audio_processor import DOWNLOAD_DIR, process_input

# --------------------------------------------------------------------------
# Storage
# --------------------------------------------------------------------------

DATA_DIR = Path("data/meetings")
DATA_DIR.mkdir(parents=True, exist_ok=True)
UPLOAD_DIR = Path(DOWNLOAD_DIR) / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {
    ".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac", ".webm",
    ".mp4", ".mov", ".mkv", ".avi",
}

# Listed in the order they run; the frontend shows the same list.
STAGES = ["audio", "transcribe", "summary", "insights", "index"]

_meetings: dict[str, dict] = {}
_lock = threading.RLock()
_chains: dict = {}
_embeddings = None
_embeddings_lock = threading.Lock()

# One job at a time: Whisper is CPU/GPU heavy and its model object isn't thread-safe.
_executor = ThreadPoolExecutor(max_workers=1)


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _path(mid: str) -> Path:
    return DATA_DIR / f"{mid}.json"


def _save(meeting: dict) -> None:
    tmp = _path(meeting["id"]).with_suffix(".tmp")
    tmp.write_text(json.dumps(meeting, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(_path(meeting["id"]))


def _update(mid: str, **fields) -> dict:
    with _lock:
        meeting = _meetings[mid]
        meeting.update(fields)
        _save(meeting)
        return meeting


def _load_all() -> None:
    for file in DATA_DIR.glob("*.json"):
        try:
            meeting = json.loads(file.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            continue
        if meeting.get("status") in ("queued", "processing"):
            meeting["status"] = "failed"
            meeting["error"] = "The server restarted before this finished. Delete it and run it again."
            _save(meeting)
        _meetings[meeting["id"]] = meeting


_load_all()


def _shared_embeddings():
    """Load the sentence-transformers model once instead of on every call."""
    global _embeddings
    with _embeddings_lock:
        if _embeddings is None:
            _embeddings = get_embeddings()
        return _embeddings


def _collection(mid: str) -> str:
    return f"meeting_{mid}"


# --------------------------------------------------------------------------
# RAG (same prompt as core/rag_engine.py, but one collection per meeting)
# --------------------------------------------------------------------------

RAG_PROMPT = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            """You are an expert meeting assistant. Answer the user's question
based ONLY on the meeting transcript context provided below.

If the answer is not found in the context, say:
"I could not find this information in the meeting transcript."

Always be concise and precise. If quoting someone, mention it clearly.

Context from meeting transcript:
{context}""",
        ),
        ("human", "{question}"),
    ]
)


def _index_transcript(mid: str, transcript: str) -> None:
    splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=50)
    docs = [
        Document(page_content=chunk, metadata={"chunk_index": i, "meeting_id": mid})
        for i, chunk in enumerate(splitter.split_text(transcript))
    ]
    Chroma.from_documents(
        documents=docs,
        embedding=_shared_embeddings(),
        collection_name=_collection(mid),
        persist_directory=CHROMA_DIR,
    )


def _chain_for(mid: str):
    with _lock:
        if mid in _chains:
            return _chains[mid]
    store = Chroma(
        collection_name=_collection(mid),
        embedding_function=_shared_embeddings(),
        persist_directory=CHROMA_DIR,
    )
    retriever = get_retriever(store, k=5)
    chain = (
        {"context": retriever | RunnableLambda(format_docs), "question": RunnablePassthrough()}
        | RAG_PROMPT
        | get_llm()
        | StrOutputParser()
    )
    with _lock:
        _chains[mid] = chain
    return chain


# --------------------------------------------------------------------------
# Pipeline
# --------------------------------------------------------------------------

def _wav_seconds(paths: list[str]) -> Optional[float]:
    total = 0.0
    try:
        for p in paths:
            with wave.open(p, "rb") as w:
                total += w.getnframes() / float(w.getframerate())
        return round(total, 1)
    except (wave.Error, OSError, ZeroDivisionError):
        return None


def _run_pipeline(mid: str, source: str, language: str) -> None:
    try:
        _update(mid, status="processing", stage="audio", progress=0.02,
                stage_detail="Downloading and converting audio")
        chunks = process_input(source)
        _update(mid, duration_seconds=_wav_seconds(chunks), progress=0.1)

        engine = "Sarvam AI" if language == "hinglish" else f"Whisper ({WHISPER_MODEL})"
        parts = []
        for i, chunk in enumerate(chunks):
            _update(mid, stage="transcribe",
                    stage_detail=f"{engine}: part {i + 1} of {len(chunks)}",
                    progress=0.1 + 0.5 * (i / len(chunks)))
            parts.append(transcribe_chunk(chunk, language=language))
        transcript = " ".join(p.strip() for p in parts).strip()
        if not transcript:
            raise RuntimeError("Transcription came back empty. Check that the audio has speech in it.")
        _update(mid, transcript=transcript, progress=0.6)

        _update(mid, stage="summary", stage_detail="Generating a title", progress=0.62)
        title = generate_title(transcript).strip().strip('"')
        _update(mid, title=title, stage_detail="Summarising each section", progress=0.66)
        _update(mid, summary=summarize(transcript), progress=0.75)

        _update(mid, stage="insights", stage_detail="Finding action items", progress=0.77)
        _update(mid, action_items=extract_action_items(transcript),
                stage_detail="Finding key decisions", progress=0.82)
        _update(mid, key_decisions=extract_key_decisions(transcript),
                stage_detail="Finding open questions", progress=0.86)
        _update(mid, open_questions=extract_questions(transcript), progress=0.9)

        _update(mid, stage="index", stage_detail="Building the search index for chat", progress=0.92)
        _index_transcript(mid, transcript)

        _update(mid, status="ready", stage=None, stage_detail=None,
                progress=1.0, completed_at=_now())
    except Exception as exc:  # surface any failure to the UI instead of dying silently
        _update(mid, status="failed", error=f"{type(exc).__name__}: {exc}")


# --------------------------------------------------------------------------
# API
# --------------------------------------------------------------------------

app = FastAPI(title="AI Video Assistant API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("FRONTEND_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

LIST_FIELDS = (
    "id", "title", "source", "source_type", "language", "status", "stage",
    "progress", "created_at", "completed_at", "duration_seconds", "error",
)


class ChatIn(BaseModel):
    question: str


@app.get("/api/health")
def health():
    return {
        "ok": True,
        "groq_key": bool(os.getenv("GROQ_API_KEY")),
        "sarvam_key": bool(os.getenv("SARVAM_API_KEY")),
        "whisper_model": WHISPER_MODEL,
        "stages": STAGES,
    }


@app.get("/api/meetings")
def list_meetings():
    with _lock:
        items = [{k: m.get(k) for k in LIST_FIELDS} for m in _meetings.values()]
    return sorted(items, key=lambda m: m["created_at"], reverse=True)


@app.post("/api/meetings", status_code=201)
def create_meeting(
    language: str = Form("english"),
    url: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
):
    language = language.lower().strip()
    if language not in ("english", "hinglish"):
        raise HTTPException(400, "Language must be 'english' or 'hinglish'.")
    if language == "hinglish" and not os.getenv("SARVAM_API_KEY"):
        raise HTTPException(400, "Hinglish needs SARVAM_API_KEY in your .env file.")
    if not os.getenv("GROQ_API_KEY"):
        raise HTTPException(400, "GROQ_API_KEY is missing from your .env file.")

    mid = uuid.uuid4().hex[:12]

    if url and url.strip():
        url = url.strip()
        if not url.startswith(("http://", "https://")):
            raise HTTPException(400, "Paste a full link starting with http:// or https://")
        source, source_label, source_type = url, url, "youtube"
    elif file is not None and file.filename:
        ext = Path(file.filename).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(400, f"{ext or 'That file type'} isn't supported. Use an audio or video file.")
        dest = UPLOAD_DIR / f"{mid}{ext}"
        with dest.open("wb") as out:
            shutil.copyfileobj(file.file, out)
        source, source_label, source_type = str(dest), file.filename, "file"
    else:
        raise HTTPException(400, "Send either a YouTube link or a file.")

    meeting = {
        "id": mid,
        "title": None,
        "source": source_label,
        "source_type": source_type,
        "language": language,
        "status": "queued",
        "stage": None,
        "stage_detail": "Waiting for the previous job to finish",
        "progress": 0.0,
        "error": None,
        "created_at": _now(),
        "completed_at": None,
        "duration_seconds": None,
        "transcript": None,
        "summary": None,
        "action_items": None,
        "key_decisions": None,
        "open_questions": None,
        "chat": [],
    }
    with _lock:
        _meetings[mid] = meeting
        _save(meeting)
    _executor.submit(_run_pipeline, mid, source, language)
    return {k: meeting.get(k) for k in LIST_FIELDS}


@app.get("/api/meetings/{mid}")
def get_meeting(mid: str):
    with _lock:
        meeting = _meetings.get(mid)
        if not meeting:
            raise HTTPException(404, "Meeting not found.")
        return dict(meeting)


@app.delete("/api/meetings/{mid}", status_code=204)
def delete_meeting(mid: str):
    with _lock:
        meeting = _meetings.get(mid)
        if not meeting:
            raise HTTPException(404, "Meeting not found.")
        if meeting["status"] in ("queued", "processing"):
            raise HTTPException(409, "This meeting is still processing. Delete it once it finishes.")
        _meetings.pop(mid)
        _chains.pop(mid, None)
        _path(mid).unlink(missing_ok=True)
    if meeting["status"] == "ready":
        try:
            Chroma(
                collection_name=_collection(mid),
                embedding_function=_shared_embeddings(),
                persist_directory=CHROMA_DIR,
            ).delete_collection()
        except Exception:
            pass


@app.post("/api/meetings/{mid}/chat")
def chat(mid: str, body: ChatIn):
    question = body.question.strip()
    if not question:
        raise HTTPException(400, "Type a question first.")
    with _lock:
        meeting = _meetings.get(mid)
        if not meeting:
            raise HTTPException(404, "Meeting not found.")
        if meeting["status"] != "ready":
            raise HTTPException(409, "Chat opens once the meeting has finished processing.")

    chain = _chain_for(mid)

    def stream():
        answer = []
        try:
            for token in chain.stream(question):
                answer.append(token)
                yield token
        except Exception as exc:
            msg = f"\n\nSomething went wrong while answering: {exc}"
            answer.append(msg)
            yield msg
        finally:
            with _lock:
                if mid in _meetings:
                    _meetings[mid]["chat"].extend([
                        {"role": "user", "content": question, "at": _now()},
                        {"role": "assistant", "content": "".join(answer), "at": _now()},
                    ])
                    _save(_meetings[mid])

    return StreamingResponse(stream(), media_type="text/plain; charset=utf-8",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.delete("/api/meetings/{mid}/chat", status_code=204)
def clear_chat(mid: str):
    with _lock:
        if mid not in _meetings:
            raise HTTPException(404, "Meeting not found.")
        _update(mid, chat=[])
