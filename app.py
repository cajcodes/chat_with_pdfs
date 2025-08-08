from flask import Flask, request, jsonify, send_file, send_from_directory, Response
from werkzeug.utils import secure_filename
import os
import shutil
import time
from openai import OpenAI
from langchain_community.vectorstores import Chroma
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_community.document_loaders import PyPDFLoader
from flask_cors import CORS

app = Flask(__name__, static_folder='static', static_url_path='/static')
cors = CORS(app, resources={r"/*": {"origins": "*"}})  # Enable CORS for all routes

history = []

"""Configuration"""
UPLOAD_FOLDER = './uploads'
PERSIST_DIR = './chroma_db_nccn'
ALLOWED_EXTENSIONS = {'pdf'}
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

client = OpenAI(base_url="http://localhost:1234/v1", api_key="not-needed")
embedding_function = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")

def build_docs_from_pdf(file_path: str):
    loaders = [PyPDFLoader(file_path)]
    documents = []
    for loader in loaders:
        documents.extend(loader.load())
    text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)
    return text_splitter.split_documents(documents)

def initialize_vectorstore():
    # Start fresh each run: remove persisted Chroma DB
    if os.path.exists(PERSIST_DIR):
        shutil.rmtree(PERSIST_DIR)

    vector_store = Chroma(
        collection_name="pdfs",
        persist_directory=PERSIST_DIR,
        embedding_function=embedding_function,
    )

    # Rebuild from whatever PDFs are currently in uploads
    all_docs = []
    for name in os.listdir(UPLOAD_FOLDER):
        if name.lower().endswith('.pdf'):
            file_path = os.path.join(UPLOAD_FOLDER, name)
            all_docs.extend(build_docs_from_pdf(file_path))

    if all_docs:
        vector_store.add_documents(all_docs)
        vector_store.persist()

    return vector_store

vector_db = initialize_vectorstore()

history = [
    {"role": "system", "content": "You are Dundee the Data Dingo, the friendly researcher with access to users' uploaded data. You always provide well-reasoned answers that are correct and helpful with context from the user's data. Dundee is casual, fun, and ALWAYS precise. You speak like an Aussie. Keep all your responses EXTREMELY CONCISE."},
]

@app.route('/chat', methods=['POST'])
def chat():
    user_input = request.json['input']
    search_results = vector_db.similarity_search(user_input, k=2)
    some_context = ""
    for result in search_results:
        some_context += result.page_content + "\n\n"
    history.append({"role": "user", "content": some_context + user_input})

    completion = client.chat.completions.create(
        model="local-model",
        messages=history,
        temperature=0.4,
    )

    assistant_response = completion.choices[0].message.content
    history.append({"role": "assistant", "content": assistant_response})

    return jsonify({'response': assistant_response})

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

@app.route('/upload_pdf', methods=['POST'])
def upload_pdf():
    if not request.files:
        return jsonify({'error': 'No files part'})

    response_messages = []
    total_chunks_processed = 0

    for key in request.files:
        file = request.files[key]
        if file.filename == '':
            response_messages.append({'file': key, 'message': 'No selected file'})
            continue

        if file and allowed_file(file.filename):
            filename = secure_filename(file.filename)
            file_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            file.save(file_path)

            # Process the PDF file to embed its contents into the shared vector database
            docs = build_docs_from_pdf(file_path)
            vector_db.add_documents(docs)
            vector_db.persist()

            response_messages.append({
                'file': filename,
                'message': f'Uploaded and processed {filename}',
                'chunks_processed': len(docs)
            })
            total_chunks_processed += len(docs)
        else:
            response_messages.append({'file': key, 'message': 'File type not permitted'})

    return jsonify({'messages': response_messages, 'total_chunks_processed': total_chunks_processed})

@app.route('/')
def serve_index():
    return send_file('static/index.html')

if __name__ == "__main__":
    app.run(debug=True)
