# AI Video Assistant

Turn a meeting recording or YouTube video into a clean summary, a list of action items and decisions, and a chatbot you can ask questions about what was said.

Give it a YouTube link or a local audio/video file and it will:

1. Pull out the audio and split it into chunks
2. Transcribe it (Whisper for English, Sarvam AI for Hinglish)
3. Generate a title, a summary, action items, key decisions and open questions
4. Let you chat with the transcript using RAG, so answers come only from what was actually said

## Features

- **YouTube or local files**: paste a URL or a file path, both work
- **Two transcription engines**
  - `english` runs OpenAI Whisper locally
  - `hinglish` uses the Sarvam AI speech-to-text-translate API and returns an English transcript
- **Long recordings are fine**: audio is split into 10-minute chunks before transcription, and the summary is built map-reduce style (summarise each part, then combine)
- **Structured insights**: title, bullet-point summary, action items (task, owner, deadline), key decisions, unresolved questions
- **Chat with your meeting**: retrieval-augmented Q&A over the transcript, with a fallback answer when the info isn't there instead of making something up

## How it works

```
YouTube URL / local file
        |
        v
  utils/audio_processor.py   download (yt-dlp) -> convert to 16kHz mono WAV -> 10 min chunks
        |
        v
  core/transcriber.py        Whisper (english) or Sarvam AI (hinglish)
        |
        v
  full transcript
        |
        +--> core/summarize.py     title + map-reduce summary
        +--> core/extractor.py     action items, decisions, open questions
        +--> core/rag_engine.py    chunk -> embed -> Chroma -> retriever -> LLM
                                   (core/vector_store.py handles the vector DB)
```

## Tech stack# AI Video Assistant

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

## Troubleshooting

**`uv trampoline failed to canonicalize script path` (Windows)**
This happens when a uv-created venv was moved or renamed. Run tools through Python instead, e.g. `python -m uvicorn ...`, or recreate the venv.

**Frontend says "Backend offline" / `ERR_CONNECTION_REFUSED`**
The API isn't running, or it crashed on startup. Start it with the command in step 3 and look for a traceback. `python -c "import api"` shows import errors quickly.

**Transcription is very slow or seems stuck**
Local Whisper on a CPU can take as long as the audio itself, or longer, and the progress bar only moves when a whole 10-minute chunk finishes. Use a smaller model (`WHISPER_MODEL=base` or `tiny`), a GPU, or the Hinglish/Sarvam route, which runs in the cloud.

**Sarvam returns 400**
Check that `SARVAM_STT_MODEL` in `.env` is set to a valid model name.

**yt-dlp warnings about "n challenge" or JS runtimes**
YouTube changes things often. Update with `pip install -U yt-dlp`. If downloads still fail, see the [yt-dlp EJS wiki](https://github.com/yt-dlp/yt-dlp/wiki/EJS).

**First run is slow**
The Whisper model and the embedding model get downloaded the first time they're used.

## Notes

- Keep `.env` out of version control (it's already in `.gitignore`).
- `downloads/`, `vector_db/` and `data/` are safe to delete if you want a clean slate. Deleting `data/` clears the meeting history in the web app.
- Sarvam's sync API only accepts audio up to 30 seconds, so each chunk is sent in 25-second pieces automatically.

## Roadmap

- [x] Web interface (Next.js + FastAPI)
- [x] Reload saved meetings and their vector stores
- [x] Streaming chat answers
- [ ] Faster English transcription (hosted Whisper or GPU)
- [ ] Export notes as a PDF report
- [ ] Timestamps in the transcript, linked back to the video
- [ ] Speaker diarization

## Contributing

Issues and pull requests are welcome. If you're planning something big, open an issue first so we can talk it through.

- **LLM**: Groq (`openai/gpt-oss-120b`) through LangChain
- **Orchestration**: LangChain (LCEL chains)
- **Speech-to-text**: OpenAI Whisper (local), Sarvam AI (API)
- **Embeddings**: `all-MiniLM-L6-v2` via HuggingFace sentence-transformers
- **Vector store**: ChromaDB
- **Audio**: yt-dlp, pydub, FFmpeg

## Project structure

```
AI-Video-Assistant/
├── main.py                  # CLI entry point and pipeline
├── test.py                  # quick end-to-end test script
├── requirements.txt
├── core/
│   ├── transcriber.py       # Whisper + Sarvam transcription
│   ├── summarize.py         # title + summary
│   ├── extractor.py         # action items, decisions, questions
│   ├── rag_engine.py        # RAG chain for Q&A
│   └── vector_store.py      # Chroma + embeddings
└── utils/
    └── audio_processor.py   # download, convert, chunk audio
```

## Getting started

### Prerequisites

- Python 3.10+
- [FFmpeg](https://ffmpeg.org/download.html) installed and on your PATH (needed by yt-dlp and pydub)
- A [Groq API key](https://console.groq.com/)
- A [Sarvam AI API key](https://www.sarvam.ai/), only if you want Hinglish support

### Installation

```bash
git clone https://github.com/suminyol/AI-Video-Assistant.git
cd AI-Video-Assistant

python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate

pip install -r requirements.txt
```

### Configuration

Create a `.env` file in the project root:

```env
GROQ_API_KEY=your_groq_api_key

# Only needed for Hinglish
SARVAM_API_KEY=your_sarvam_api_key
SARVAM_STT_MODEL=your_sarvam_model_name

# Optional: tiny / base / small / medium / large (default: small)
WHISPER_MODEL=small
```

## Usage

```bash
python main.py
```

You'll be asked for:

```
Enter YouTube URL or local file path: https://www.youtube.com/watch?v=...
Language (english/hinglish): english
```

After processing you'll see the title, summary, action items, key decisions and open questions. Then you drop into a chat where you can ask things like:

```
You: What deadline was agreed for the report?
You: Who is responsible for the client follow-up?
You: exit
```

Type `exit`, `quit` or `q` to leave the chat.

### Use it from your own code

```python
from dotenv import load_dotenv
load_dotenv()

from main import run_pipeline
from core.rag_engine import ask_question

result = run_pipeline("path/to/meeting.mp4", language="english")

print(result["title"])
print(result["summary"])
print(result["action_items"])

answer = ask_question(result["rag_chain"], "What were the main decisions?")
```

`run_pipeline` returns a dict with `title`, `transcript`, `summary`, `action_items`, `key_decisions`, `open_questions` and `rag_chain`.

## Notes

- The first run downloads the Whisper model and the embedding model, so it takes a bit longer.
- Whisper runs locally. Larger models are more accurate but much slower without a GPU.
- Downloaded audio goes to `downloads/` and the vector index is stored in `vector_db/`. Both are safe to delete.
- Sarvam's sync API only accepts audio up to 30 seconds, so each chunk is sent in 25-second pieces automatically.
- Keep your `.env` out of version control (it's already in `.gitignore`).

## Roadmap

- [ ] Streamlit web interface
- [ ] Export results as a PDF report
- [ ] Reload a saved vector store for past meetings
- [ ] Speaker diarization

## Contributing

Issues and pull requests are welcome. If you're planning something big, open an issue first so we can talk it through.
