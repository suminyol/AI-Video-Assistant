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

## Tech stack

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
