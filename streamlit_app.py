import os
import json
import time
from pathlib import Path
from typing import Annotated, List

import streamlit as st
from dotenv import load_dotenv
from langchain_chroma import Chroma
from langchain_community.document_loaders import DirectoryLoader, PyPDFLoader
from langchain_core.documents import Document
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage
from langchain_google_genai import ChatGoogleGenerativeAI, GoogleGenerativeAIEmbeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
try:
    from langgraph.checkpoint.memory import MemorySaver
except ImportError:
    from langgraph.checkpoint.memory import InMemorySaver as MemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages
from typing_extensions import TypedDict


PROJECT_ROOT = Path(__file__).resolve().parent
PDF_DIR = PROJECT_ROOT / "data" / "pdfs"
CACHE_PATH = PROJECT_ROOT / "data" / "cache" / "pdf_pages.json"
CHROMA_DIR = PROJECT_ROOT / "chroma_db"
COLLECTION_NAME = "dinosaurios_nhm_gemini_embedding_2"

SYSTEM_PROMPT = """Eres un asistente experto en dinosaurios y paleontologia divulgativa.

Responde siempre en espanol claro, didactico y preciso.
Usa solo la informacion del contexto recuperado de los PDFs y la conversacion.
Si el contexto no contiene informacion suficiente, dilo y ofrece una forma de acotar la pregunta.
No inventes especies, fechas, cifras, conclusiones cientificas ni datos no documentados.
Diferencia dinosaurios de otros reptiles prehistoricos cuando sea relevante.
Cuando respondas, cita las fuentes documentales usadas con el nombre del PDF.

Contexto recuperado:
{context}
"""


class AgentState(TypedDict):
    messages: Annotated[List[BaseMessage], add_messages]
    context: List[Document]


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


def load_documents() -> List[Document]:
    if CACHE_PATH.exists():
        raw_pages = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
        return [
            Document(page_content=item["page_content"], metadata=item["metadata"])
            for item in raw_pages
        ]

    loader = DirectoryLoader(
        str(PDF_DIR),
        glob="**/*.pdf",
        loader_cls=PyPDFLoader,
        show_progress=False,
    )
    docs = loader.load()

    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    CACHE_PATH.write_text(
        json.dumps(
            [
                {"page_content": doc.page_content, "metadata": doc.metadata}
                for doc in docs
            ],
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    return docs


def add_documents_in_batches(vectorstore: Chroma, documents: List[Document]) -> None:
    batch_size = max(1, env_int("RAG_INDEX_BATCH_SIZE", 1))
    pause_seconds = max(0.0, env_float("RAG_INDEX_BATCH_SLEEP", 1.5))

    for start in range(0, len(documents), batch_size):
        end = min(start + batch_size, len(documents))
        vectorstore.add_documents(documents[start:end])
        if pause_seconds and end < len(documents):
            time.sleep(pause_seconds)


@st.cache_resource(show_spinner="Creando indice vectorial...")
def build_graph():
    load_dotenv(PROJECT_ROOT / ".env", encoding="utf-8-sig")

    api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
    if not api_key:
        raise RuntimeError("Falta GEMINI_API_KEY en el archivo .env")

    embedding_model = os.getenv("GEMINI_EMBEDDING_MODEL", "models/gemini-embedding-2")
    chat_model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash-lite")

    docs = load_documents()
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=env_int("RAG_CHUNK_SIZE", 2200),
        chunk_overlap=env_int("RAG_CHUNK_OVERLAP", 300),
        separators=["\n\n", "\n", ". ", " ", ""],
    )
    chunks = splitter.split_documents(docs)

    embeddings = GoogleGenerativeAIEmbeddings(
        model=embedding_model,
        google_api_key=api_key,
    )

    CHROMA_DIR.mkdir(parents=True, exist_ok=True)
    vectorstore = Chroma(
        collection_name=COLLECTION_NAME,
        persist_directory=str(CHROMA_DIR),
        embedding_function=embeddings,
    )
    indexed_count = vectorstore._collection.count()
    if indexed_count != len(chunks):
        if indexed_count:
            vectorstore.delete_collection()
            vectorstore = Chroma(
                collection_name=COLLECTION_NAME,
                persist_directory=str(CHROMA_DIR),
                embedding_function=embeddings,
            )
        add_documents_in_batches(vectorstore, chunks)

    retriever = vectorstore.as_retriever(search_kwargs={"k": 5})
    llm = ChatGoogleGenerativeAI(
        model=chat_model,
        temperature=0.2,
        google_api_key=api_key,
    )

    def format_docs(documents: List[Document]) -> str:
        parts = []
        for doc in documents:
            source = Path(doc.metadata.get("source", "documento")).name
            page = doc.metadata.get("page")
            page_text = f", pagina {page + 1}" if isinstance(page, int) else ""
            parts.append(f"Fuente: {source}{page_text}\n{doc.page_content}")
        return "\n\n---\n\n".join(parts)

    def retrieval_query(messages: List[BaseMessage]) -> str:
        recent = messages[-5:]
        lines = []
        for message in recent:
            role = "Usuario" if isinstance(message, HumanMessage) else "Asistente"
            lines.append(f"{role}: {message.content}")
        return "\n".join(lines)

    def retrieve(state: AgentState):
        query = retrieval_query(state["messages"])
        return {"context": retriever.invoke(query)}

    def generate(state: AgentState):
        context = format_docs(state["context"])
        messages = [SystemMessage(content=SYSTEM_PROMPT.format(context=context))]
        messages.extend(state["messages"][-8:])
        response = llm.invoke(messages)
        return {"messages": [response]}

    builder = StateGraph(AgentState)
    builder.add_node("retrieve", retrieve)
    builder.add_node("generate", generate)
    builder.add_edge(START, "retrieve")
    builder.add_edge("retrieve", "generate")
    builder.add_edge("generate", END)

    return builder.compile(checkpointer=MemorySaver())


st.set_page_config(page_title="Asistente Experto en Dinosaurios")
st.title("Asistente experto en dinosaurios")

try:
    graph = build_graph()
except Exception as exc:
    st.error(str(exc))
    st.stop()

if "thread_id" not in st.session_state:
    st.session_state.thread_id = "streamlit-dinosaurios"
if "messages" not in st.session_state:
    st.session_state.messages = []

for message in st.session_state.messages:
    with st.chat_message(message["role"]):
        st.markdown(message["content"])

question = st.chat_input("Pregunta sobre dinosaurios, fosiles, huellas, habitats o aves")
if question:
    st.session_state.messages.append({"role": "user", "content": question})
    with st.chat_message("user"):
        st.markdown(question)

    config = {"configurable": {"thread_id": st.session_state.thread_id}}
    result = graph.invoke({"messages": [HumanMessage(content=question)]}, config)
    answer = result["messages"][-1].content

    st.session_state.messages.append({"role": "assistant", "content": answer})
    with st.chat_message("assistant"):
        st.markdown(answer)
