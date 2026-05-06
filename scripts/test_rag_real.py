import json
import os
import time
from pathlib import Path

from dotenv import load_dotenv
from langchain_chroma import Chroma
from langchain_core.documents import Document
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_google_genai import ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter


PROJECT_ROOT = Path(__file__).resolve().parents[1]
CACHE_PATH = PROJECT_ROOT / "data" / "cache" / "pdf_pages.json"
CHROMA_DIR = PROJECT_ROOT / "chroma_db"
COLLECTION_NAME = "dinosaurios_nhm_gemini_embedding_2"


def env_int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except ValueError:
        return default


def env_float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, str(default)))
    except ValueError:
        return default


def add_documents_in_batches(vectorstore: Chroma, documents: list[Document]) -> None:
    batch_size = max(1, env_int("RAG_INDEX_BATCH_SIZE", 1))
    pause_seconds = max(0.0, env_float("RAG_INDEX_BATCH_SLEEP", 1.5))

    for start in range(0, len(documents), batch_size):
        end = min(start + batch_size, len(documents))
        print(f"index_batch {start + 1}-{end}/{len(documents)}")
        vectorstore.add_documents(documents[start:end])
        if pause_seconds and end < len(documents):
            time.sleep(pause_seconds)


def main() -> None:
    load_dotenv(PROJECT_ROOT / ".env", encoding="utf-8-sig")
    api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
    if not api_key:
        raise RuntimeError("Falta GEMINI_API_KEY en .env")

    raw_pages = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
    documents = [
        Document(page_content=item["page_content"], metadata=item["metadata"])
        for item in raw_pages
    ]

    splitter = RecursiveCharacterTextSplitter(
        chunk_size=env_int("RAG_CHUNK_SIZE", 2200),
        chunk_overlap=env_int("RAG_CHUNK_OVERLAP", 300),
        separators=["\n\n", "\n", ". ", " ", ""],
    )
    chunks = splitter.split_documents(documents)

    print("pages", len(documents))
    print("chunks", len(chunks))

    embeddings = GoogleGenerativeAIEmbeddings(
        model=os.getenv("GEMINI_EMBEDDING_MODEL", "models/gemini-embedding-2"),
        google_api_key=api_key,
    )

    start = time.time()
    CHROMA_DIR.mkdir(parents=True, exist_ok=True)
    vectorstore = Chroma(
        collection_name=COLLECTION_NAME,
        persist_directory=str(CHROMA_DIR),
        embedding_function=embeddings,
    )
    indexed_count = vectorstore._collection.count()
    print("indexed_before", indexed_count)
    if indexed_count != len(chunks):
        if indexed_count:
            print("reset_partial_index", indexed_count, "expected", len(chunks))
            vectorstore.delete_collection()
            vectorstore = Chroma(
                collection_name=COLLECTION_NAME,
                persist_directory=str(CHROMA_DIR),
                embedding_function=embeddings,
            )
        add_documents_in_batches(vectorstore, chunks)

    print("chroma_count", vectorstore._collection.count())
    print("chroma_seconds", round(time.time() - start, 1))

    retriever = vectorstore.as_retriever(search_kwargs={"k": 5})
    question = "Que relacion hay entre dinosaurios y aves?"
    retrieved = retriever.invoke(question)

    print("retrieved", len(retrieved))
    print("sources", sorted({Path(doc.metadata.get("source", "")).name for doc in retrieved}))

    context = "\n\n---\n\n".join(
        [
            (
                f"Fuente: {Path(doc.metadata.get('source', '')).name}, "
                f"pagina {doc.metadata.get('page', 0) + 1}\n{doc.page_content}"
            )
            for doc in retrieved
        ]
    )

    system_prompt = (
        "Eres un asistente experto en dinosaurios y paleontologia divulgativa. "
        "Responde en espanol usando solo el contexto recuperado. "
        "Cita los PDFs usados.\n\n"
        f"Contexto:\n{context}"
    )
    llm = ChatGoogleGenerativeAI(
        model=os.getenv("GEMINI_MODEL", "gemini-2.5-flash-lite"),
        temperature=0.2,
        google_api_key=api_key,
    )
    answer = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=question)])

    print("answer_start")
    print(answer.content[:1200])


if __name__ == "__main__":
    main()
