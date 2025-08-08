## Chat with PDFs (Flask + Chroma + Local LLM)

Small Flask app that lets you upload PDFs, embeds them into a local Chroma vector DB using `sentence-transformers/all-MiniLM-L6-v2`, and chat with an LLM that is prompted with the most relevant chunks from your documents.

### Features
- **PDF upload**: Splits and embeds pages into Chroma for retrieval
- **RAG chat**: Retrieves top-k (k=2) chunks per query and sends to an OpenAI-compatible LLM API
- **Simple UI**: Served from `static/index.html`

### Requirements
- Python 3.11+
- A local OpenAI-compatible server at `http://localhost:1234/v1` (e.g., LM Studio “OpenAI Compatible Server”, llama.cpp server, or similar). The URL is hardcoded in `app.py` and can be changed if needed.

### Quickstart
```bash
cd /Users/christopher/Local/chat_with_pdfs

# 1) Create & activate venv
python3 -m venv venv
source venv/bin/activate

# 2) Install dependencies
pip install -r requirements.txt

# 3) Ensure folders exist (created on demand, but you can create explicitly)
mkdir -p uploads

# 4) Start your local OpenAI-compatible server on port 1234
#    (e.g., LM Studio: enable "OpenAI Compatible Server" on 127.0.0.1:1234)

# 5) Run the app
python app.py
```

Then open `http://localhost:5000/` in your browser.

### Endpoints
- **GET /**: Serves the UI from `static/index.html`.
- **POST /upload_pdf**: Upload one or more PDFs. Content-Type: `multipart/form-data`.
  - Accepts arbitrary field names. Only `.pdf` files are processed.
  - Example:
    ```bash
    curl -X POST \
      -F "file1=@/absolute/path/to/your.pdf" \
      -F "file2=@/absolute/path/to/another.pdf" \
      http://localhost:5000/upload_pdf
    ```
- **POST /chat**: Chat with your PDFs. Body: JSON `{ "input": "your question" }`.
  - Example:
    ```bash
    curl -X POST http://localhost:5000/chat \
      -H 'Content-Type: application/json' \
      -d '{"input": "Summarize the key terms of the contract"}'
    ```

### How it works (high level)
1. PDFs are loaded with `PyPDFLoader`, split using `RecursiveCharacterTextSplitter` (chunk_size=1000, overlap=100), and embedded via `HuggingFaceEmbeddings`.
2. Chunks are persisted to `./chroma_db_nccn` (ignored by git).
3. For each chat turn, the app retrieves top-2 similar chunks and prepends them to the user message before calling the LLM at `http://localhost:1234/v1`.

### Configuration
- LLM endpoint and API key are in `app.py`:
  ```python
  client = OpenAI(base_url="http://localhost:1234/v1", api_key="not-needed")
  ```
  Change `base_url` to match your server. Many local servers ignore the API key.
- Embedding model: `sentence-transformers/all-MiniLM-L6-v2`. The first run will download it.
- Vector DB path: `./chroma_db_nccn`. Delete this folder to rebuild embeddings from scratch.
- Uploads folder: `./uploads`. Only PDFs are accepted.

### Notes
- The UI makes requests to `/upload_pdf` and `/chat`. You can also use cURL as shown above.
- If you switch to another OpenAI-compatible server (e.g., ollama’s OpenAI port), update `base_url` accordingly.
- This app is intentionally minimal; no authentication is included.

### Project structure
```
chat_with_pdfs/
  app.py
  requirements.txt
  static/
  uploads/
  chroma_db_nccn/            # created at runtime (ignored by git)
  venv/                      # your virtualenv (ignored by git)
```

### Troubleshooting
- Model doesn’t respond: verify your local LLM server is running at `http://localhost:1234/v1` and that the model is loaded.
- Import errors: ensure you are in the virtual environment and `pip install -r requirements.txt` succeeded.
- Slow first query: embedding model and tokenizer may download on first use.

### License
MIT (or your choice)


