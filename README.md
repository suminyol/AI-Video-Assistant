# AI Video Assistant

Turn a meeting recording or a YouTube video into notes you can actually use: a title, a summary, action items with owners and deadlines, key decisions, open questions, and a chat that answers only from what was said in the recording.

You can use it in two ways:

- **Web app**: a Next.js frontend backed by a FastAPI server. Paste a link or upload a file, watch it process live, then read the notes and chat with the meeting.
- **CLI**: run `main.py`, answer two prompts, and get everything in the terminal.

## Features

- **YouTube links or local files**: paste a URL or upload an audio/video file (mp3, wav, m4a, mp4, mov, mkv and more)
- **Two transcription engines**
  - `english`: OpenAI Whisper, running locally
  - `hinglish`: Sarvam AI's speech-to-text-translate API, which returns an English transcript
- **Long recordings**: audio is split into 10-minute chunks, and the summary is built map-reduce style (summarise each part, then combine)
- **Structured notes**: title, bullet-point summary, action items (task, owner, deadline), key decisions, unresolved questions
- **Chat with the meeting**: RAG over the transcript with streamed answers. If the answer isn't in the transcript, it says so instead of making something up
- **Live progress**: the web UI shows which step is running (download, transcription part X of Y, summary, insights, indexing)
- **History**: every processed meeting is saved, including its chat, so you can come back to it after a restart
- **One index per meeting**: each meeting gets its own Chroma collection, so chatting with one never pulls in context from another
- **Transcript search** with highlighted matches, and **Markdown export** of the full notes

## How it works

```
YouTube URL / uploaded file
        |
        v
  utils/audio_processor.py   download (yt-dlp) -> WAV -> 10 min chunks
        |
        v
  core/transcriber.py        Whisper (english) or Sarvam AI (hinglish)
        |
        v
  full transcript
        |
        +--> core/summarize.py     title + map-reduce summary
        +--> core/extractor.py     action items, decisions, open questions
        +--> core/vector_store.py  split -> embed -> Chroma
                    |
                    v
             core/rag_engine.py    retriever -> prompt -> Groq LLM -> answer
```

In the web app, `api.py` runs these same steps one at a time in a background worker. It saves progress after each step, and the frontend polls it to show live progress.

```
Next.js (localhost:3000)  <--- REST + streaming --->  FastAPI api.py (localhost:8000)
                                                            |
                                                            +-- core/ and utils/ pipeline
                                                            +-- data/meetings/*.json   (results + chat history)
                                                            +-- vector_db/             (one Chroma collection per meeting)
```

## Tech stack

| Part | Tools |
| --- | --- |
| LLM | Groq (`openai/gpt-oss-120b`) through LangChain |
| Orchestration | LangChain (LCEL chains) |
| Speech-to-text | OpenAI Whisper (local), Sarvam AI (API) |
| Embeddings | `all-MiniLM-L6-v2` via sentence-transformers |
| Vector store | ChromaDB |
| Audio | yt-dlp, pydub, FFmpeg |
| Backend API | FastAPI, Uvicorn |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, react-markdown |

## Project structure

```
AI-Video-Assistant/
├── api.py                    # FastAPI server for the web app
├── main.py                   # CLI entry point and pipeline
├── test.py                   # quick end-to-end test script
├── requirements.txt
├── core/
│   ├── transcriber.py        # Whisper + Sarvam transcription
│   ├── summarize.py          # title + summary
│   ├── extractor.py          # action items, decisions, questions
│   ├── rag_engine.py         # RAG chain for Q&A
│   └── vector_store.py       # Chroma + embeddings
├── utils/
│   └── audio_processor.py    # download, convert, chunk audio
└── frontend/
    ├── app/
    │   ├── page.tsx                # home: new analysis + meeting history
    │   ├── meetings/[id]/page.tsx  # progress view / results view
    │   ├── layout.tsx
    │   └── globals.css             # theme, waveform, markdown styles
    ├── components/
    │   ├── NewAnalysis.tsx         # link / upload form
    │   ├── MeetingList.tsx         # history list
    │   ├── ProcessingView.tsx      # live progress
    │   ├── MeetingView.tsx         # notes tabs + export
    │   ├── TranscriptView.tsx      # searchable transcript
    │   ├── ChatPanel.tsx           # streaming chat
    │   ├── Waveform.tsx
    │   ├── Header.tsx
    │   └── Markdown.tsx
    └── lib/
        ├── api.ts                  # API client
        ├── types.ts
        └── format.ts
```

These folders are created at runtime and are git-ignored: `downloads/` (audio and uploads), `vector_db/` (Chroma) and `data/meetings/` (saved results).

## Getting started

### Prerequisites

- Python 3.10+
- Node.js 20.9+ (only for the web app)
- [FFmpeg](https://ffmpeg.org/download.html) installed and on your PATH (yt-dlp and pydub both need it)
- A [Groq API key](https://console.groq.com/)
- A [Sarvam AI API key](https://www.sarvam.ai/), only if you want Hinglish

### 1. Clone and install the backend

```bash
git clone https://github.com/suminyol/AI-Video-Assistant.git
cd AI-Video-Assistant

python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
pip install fastapi "uvicorn[standard]" python-multipart
```

### 2. Configure environment variables

Create a `.env` file in the project root:

```env
GROQ_API_KEY=your_groq_api_key

# Only needed for Hinglish
SARVAM_API_KEY=your_sarvam_api_key
SARVAM_STT_MODEL=your_sarvam_model_name

# Optional: tiny / base / small / medium / large (default: small)
WHISPER_MODEL=small

# Optional: origins allowed to call the API (default: localhost:3000)
FRONTEND_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

### 3. Start the API

From the project root, with the venv active:

```bash
python -m uvicorn api:app --reload --port 8000
```

Keep this terminal open. When the server is up you'll see `Uvicorn running on http://127.0.0.1:8000`. To check it's working, open http://127.0.0.1:8000/api/health, or http://127.0.0.1:8000/docs for the interactive API docs.

Add `--no-access-log` if the progress polling lines clutter the terminal.

### 4. Start the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000. The badge in the top right should say "Backend connected".

If the API runs somewhere other than `http://localhost:8000`, create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://your-api-host:8000
```

## Using the web app

1. Choose **YouTube link** or **Upload a file**, and pick the spoken language (English or Hinglish).
2. Click **Analyze recording**. You'll land on the progress page, which shows each step as it runs. You can leave the page; processing continues in the background.
3. When it's done, use the tabs to switch between Summary, Action items, Decisions, Open questions and the full Transcript.
4. Ask questions in the chat panel on the right, for example "Who owns the follow-ups?" or "Were any deadlines mentioned?"
5. **Download notes** saves everything as a Markdown file.

Jobs run one at a time. If you start a second one while the first is still running, it waits in the queue.

## Using the CLI

```bash
python main.py
```

You'll be asked for:

```
Enter YouTube URL or local file path: https://www.youtube.com/watch?v=...
Language (english/hinglish): english
```

It prints the title, summary, action items, decisions and open questions, then opens a chat. Type `exit`, `quit` or `q` to leave.

### From your own code

```python
from dotenv import load_dotenv
load_dotenv()

from main import run_pipeline
from core.rag_engine import ask_question

result = run_pipeline("path/to/meeting.mp4", language="english")

print(result["title"])
print(result["summary"])

answer = ask_question(result["rag_chain"], "What were the main decisions?")
```

`run_pipeline` returns a dict with `title`, `transcript`, `summary`, `action_items`, `key_decisions`, `open_questions` and `rag_chain`.

## API reference

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/health` | Server status and which API keys are set |
| GET | `/api/meetings` | All meetings, newest first |
| POST | `/api/meetings` | Start processing. Form data: `language` (`english` / `hinglish`), plus either `url` or `file` |
| GET | `/api/meetings/{id}` | Full results, or live `status`, `stage` and `progress` while running |
| DELETE | `/api/meetings/{id}` | Delete a meeting and its vector collection |
| POST | `/api/meetings/{id}/chat` | Ask a question. JSON body `{"question": "..."}`. The answer streams back as plain text |
| DELETE | `/api/meetings/{id}/chat` | Clear the chat history |

A meeting's `status` goes `queued` → `processing` → `ready` (or `failed`, with an `error` message). While it's processing, `stage` is one of `audio`, `transcribe`, `summary`, `insights`, `index`.

## Notes

- The first run downloads the Whisper model and the embedding model, so it takes a bit longer.
- Whisper runs locally. Larger models are more accurate but much slower without a GPU; `base` or `tiny` are faster on a CPU.
- Keep `.env` out of version control (it's already in `.gitignore`).
- `downloads/`, `vector_db/` and `data/` are safe to delete if you want a clean slate. Deleting `data/` clears the meeting history in the web app.
- Sarvam's sync API only accepts audio up to 30 seconds, so each chunk is sent in 25-second pieces automatically.

## Roadmap

- [x] Web interface (Next.js + FastAPI)
- [x] Reload saved meetings and their vector stores
- [x] Streaming chat answers
- [ ] Faster English transcription (hosted Whisper or GPU)
- [ ] Export notes as a PDF report (currently .md)
- [ ] Timestamps in the transcript, linked back to the video
- [ ] Speaker diarization
