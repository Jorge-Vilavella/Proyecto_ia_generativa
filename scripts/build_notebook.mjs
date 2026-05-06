import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const notebookDir = path.join(root, "notebooks");
fs.mkdirSync(notebookDir, { recursive: true });

const md = (source) => ({
  cell_type: "markdown",
  metadata: {},
  source: source.trim().split("\n").map((line, index, arr) => line + (index < arr.length - 1 ? "\n" : "")),
});

const code = (source) => ({
  cell_type: "code",
  execution_count: null,
  metadata: {},
  outputs: [],
  source: source.trim().split("\n").map((line, index, arr) => line + (index < arr.length - 1 ? "\n" : "")),
});

const cells = [
  md(`# Proyecto Final - IA Generativa

# Asistente Experto en Dinosaurios con Gemini, RAG y LangGraph

Dominio elegido: dinosaurios y paleontologia divulgativa.

Objetivo del notebook:

- Cargar PDFs educativos del Natural History Museum.
- Crear una base vectorial en ChromaDB.
- Usar Gemini Embeddings para indexar los documentos.
- Construir un agente con LangGraph que combine recuperacion RAG, Gemini como LLM y memoria conversacional.
- Probar el asistente con preguntas documentadas y una celda interactiva.`),

  md(`## 1. Instalacion

Si ejecutas este notebook desde el proyecto local, instala primero:

\`\`\`powershell
pip install -r requirements.txt
\`\`\`

En Google Colab puedes descomentar y ejecutar la siguiente celda.`),

  code(`# En Google Colab, descomenta esta linea:
# !pip install -q chromadb pypdf langchain langchain-chroma langchain-community langchain-core langchain-google-genai langchain-text-splitters langgraph python-dotenv`),

  md(`## 2. Carga de configuracion

El proyecto espera una variable de entorno \`GEMINI_API_KEY\`, como en los ejercicios de clase. Tambien acepta \`GOOGLE_API_KEY\` por compatibilidad. Copia \`.env.example\` como \`.env\` y pon tu API key de Gemini.`),

  code(`import os
from pathlib import Path

from dotenv import load_dotenv

PROJECT_ROOT = Path.cwd()
if PROJECT_ROOT.name == "notebooks":
    PROJECT_ROOT = PROJECT_ROOT.parent

load_dotenv(PROJECT_ROOT / ".env", encoding="utf-8-sig")

API_KEY = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash-lite")
GEMINI_EMBEDDING_MODEL = os.getenv("GEMINI_EMBEDDING_MODEL", "models/gemini-embedding-2")

if not API_KEY:
    raise ValueError("Falta GEMINI_API_KEY. Crea un archivo .env a partir de .env.example y pega tu API key de Gemini.")

PDF_DIR = PROJECT_ROOT / "data" / "pdfs"
CACHE_PATH = PROJECT_ROOT / "data" / "cache" / "pdf_pages.json"
CHROMA_DIR = PROJECT_ROOT / "chroma_db"
COLLECTION_NAME = "dinosaurios_nhm_gemini_embedding_2"

print("Proyecto:", PROJECT_ROOT)
print("PDFs:", PDF_DIR)
print("LLM:", GEMINI_MODEL)
print("Embeddings:", GEMINI_EMBEDDING_MODEL)`),

  md(`## 3. Cargar PDFs

La base de conocimiento usa PDFs educativos del Natural History Museum. Cada pagina se carga como documento con metadatos de fuente y pagina.`),

  code(`import json

from langchain_community.document_loaders import DirectoryLoader, PyPDFLoader
from langchain_core.documents import Document

if CACHE_PATH.exists():
    raw_pages = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
    documents = [
        Document(page_content=item["page_content"], metadata=item["metadata"])
        for item in raw_pages
    ]
    print("Paginas cargadas desde cache:", CACHE_PATH)
else:
    loader = DirectoryLoader(
        str(PDF_DIR),
        glob="**/*.pdf",
        loader_cls=PyPDFLoader,
        show_progress=False,
    )
    documents = loader.load()

    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    CACHE_PATH.write_text(
        json.dumps(
            [
                {"page_content": doc.page_content, "metadata": doc.metadata}
                for doc in documents
            ],
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )
    print("Cache de paginas creado:", CACHE_PATH)

print(f"Paginas cargadas: {len(documents)}")
for pdf in sorted(PDF_DIR.glob("*.pdf")):
    pages = [doc for doc in documents if Path(doc.metadata.get("source", "")).name == pdf.name]
    print("-", pdf.name, "| paginas:", len(pages))`),

  md(`## 4. Chunking

Dividimos el texto en fragmentos con solapamiento. Esto mejora la recuperacion porque cada chunk mantiene contexto suficiente sin ser demasiado grande.`),

  code(`from langchain_text_splitters import RecursiveCharacterTextSplitter

CHUNK_SIZE = int(os.getenv("RAG_CHUNK_SIZE", "2200"))
CHUNK_OVERLAP = int(os.getenv("RAG_CHUNK_OVERLAP", "300"))

splitter = RecursiveCharacterTextSplitter(
    chunk_size=CHUNK_SIZE,
    chunk_overlap=CHUNK_OVERLAP,
    separators=["\\n\\n", "\\n", ". ", " ", ""],
)

chunks = splitter.split_documents(documents)

print("Tamano de chunk:", CHUNK_SIZE)
print("Solapamiento:", CHUNK_OVERLAP)
print(f"Chunks generados: {len(chunks)}")
print(chunks[0].page_content[:600])`),

  md(`## 5. Crear ChromaDB con Gemini Embeddings

Esta celda crea el indice local en \`chroma_db/\`. Si ya existe, lo reutiliza para no recalcular embeddings en cada ejecucion.`),

  code(`import time

from langchain_chroma import Chroma
from langchain_google_genai import GoogleGenerativeAIEmbeddings

embeddings = GoogleGenerativeAIEmbeddings(
    model=GEMINI_EMBEDDING_MODEL,
    google_api_key=API_KEY,
)

def add_documents_in_batches(vectorstore, documents):
    batch_size = max(1, int(os.getenv("RAG_INDEX_BATCH_SIZE", "1")))
    pause_seconds = max(0.0, float(os.getenv("RAG_INDEX_BATCH_SLEEP", "1.5")))

    for start in range(0, len(documents), batch_size):
        end = min(start + batch_size, len(documents))
        print(f"Indexando lote {start + 1}-{end}/{len(documents)}")
        vectorstore.add_documents(documents[start:end])
        if pause_seconds and end < len(documents):
            time.sleep(pause_seconds)


CHROMA_DIR.mkdir(parents=True, exist_ok=True)
vectorstore = Chroma(
    collection_name=COLLECTION_NAME,
    persist_directory=str(CHROMA_DIR),
    embedding_function=embeddings,
)

indexed_count = vectorstore._collection.count()
if indexed_count != len(chunks):
    if indexed_count:
        print(f"Indice parcial o antiguo detectado ({indexed_count}/{len(chunks)}). Se recrea la coleccion.")
        vectorstore.delete_collection()
        vectorstore = Chroma(
            collection_name=COLLECTION_NAME,
            persist_directory=str(CHROMA_DIR),
            embedding_function=embeddings,
        )
    add_documents_in_batches(vectorstore, chunks)
    print("Coleccion ChromaDB creada:", COLLECTION_NAME)
else:
    print("Coleccion ChromaDB existente cargada:", COLLECTION_NAME)


retriever = vectorstore.as_retriever(search_kwargs={"k": 5})

print("Documentos indexados:", vectorstore._collection.count())
print("Directorio Chroma:", CHROMA_DIR)`),

  md(`## 6. Prueba de recuperacion

Antes de conectar el agente, verificamos que el retriever encuentra fragmentos relevantes.`),

  code(`test_query = "Que relacion hay entre dinosaurios y aves?"
retrieved_docs = retriever.invoke(test_query)

for i, doc in enumerate(retrieved_docs, start=1):
    source = Path(doc.metadata.get("source", "documento")).name
    page = doc.metadata.get("page")
    page_label = f" pagina {page + 1}" if isinstance(page, int) else ""
    print(f"--- Resultado {i}: {source}{page_label} ---")
    print(doc.page_content[:700])
    print()`),

  md(`## 7. System prompt

El prompt define rol, tono, limites y comportamiento ante falta de informacion. Esta documentado tambien en el README.`),

  code(`SYSTEM_PROMPT = """Eres un asistente experto en dinosaurios y paleontologia divulgativa.

Responde siempre en espanol claro, didactico y preciso.
Usa solo la informacion del contexto recuperado de los PDFs y la conversacion.
Si el contexto no contiene informacion suficiente, dilo y ofrece una forma de acotar la pregunta.
No inventes especies, fechas, cifras, conclusiones cientificas ni datos no documentados.
Diferencia dinosaurios de otros reptiles prehistoricos cuando sea relevante.
Cuando respondas, cita las fuentes documentales usadas con el nombre del PDF.

Contexto recuperado:
{context}
"""

print(SYSTEM_PROMPT)`),

  md(`## 8. Agente LangGraph con RAG y memoria

El grafo tiene dos nodos:

- \`retrieve\`: recupera contexto de ChromaDB usando la pregunta actual y los turnos recientes.
- \`generate\`: genera la respuesta con Gemini usando system prompt, contexto y memoria.

La memoria se implementa con \`MemorySaver\`, igual que en los ejercicios de LangGraph, y se conserva por \`thread_id\`.`),

  code(`from typing import Annotated, List
from typing_extensions import TypedDict

from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage
from langchain_google_genai import ChatGoogleGenerativeAI
try:
    from langgraph.checkpoint.memory import MemorySaver
except ImportError:
    from langgraph.checkpoint.memory import InMemorySaver as MemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages


class AgentState(TypedDict):
    messages: Annotated[List[BaseMessage], add_messages]
    context: List[Document]


llm = ChatGoogleGenerativeAI(
    model=GEMINI_MODEL,
    temperature=0.2,
    google_api_key=API_KEY,
)


def format_docs(docs: List[Document]) -> str:
    parts = []
    for doc in docs:
        source = Path(doc.metadata.get("source", "documento")).name
        page = doc.metadata.get("page")
        page_label = f", pagina {page + 1}" if isinstance(page, int) else ""
        parts.append(f"Fuente: {source}{page_label}\\n{doc.page_content}")
    return "\\n\\n---\\n\\n".join(parts)


def build_retrieval_query(messages: List[BaseMessage]) -> str:
    recent = messages[-5:]
    lines = []
    for message in recent:
        if isinstance(message, HumanMessage):
            role = "Usuario"
        elif isinstance(message, AIMessage):
            role = "Asistente"
        else:
            role = "Sistema"
        lines.append(f"{role}: {message.content}")
    return "\\n".join(lines)


def retrieve(state: AgentState):
    query = build_retrieval_query(state["messages"])
    docs = retriever.invoke(query)
    return {"context": docs}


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

memory = MemorySaver()
graph = builder.compile(checkpointer=memory)

print("Agente compilado con LangGraph y memoria en memoria.")`),

  md(`## 9. Funcion de consulta`),

  code(`def ask(question: str, thread_id: str = "demo") -> str:
    config = {"configurable": {"thread_id": thread_id}}
    result = graph.invoke({"messages": [HumanMessage(content=question)]}, config)
    return result["messages"][-1].content`),

  md(`## 10. Cinco preguntas de ejemplo documentadas

Estas preguntas cubren definicion, periodos, alimentacion, huellas y relacion con aves.`),

  code(`example_questions = [
    "Que es un dinosaurio?",
    "En que periodos vivieron los dinosaurios?",
    "Que comian los dinosaurios?",
    "Que informacion pueden aportar las huellas de dinosaurio?",
    "Que relacion hay entre dinosaurios y aves?",
]

for idx, question in enumerate(example_questions, start=1):
    print(f"\\n### Pregunta {idx}: {question}")
    answer = ask(question, thread_id="ejemplos_documentados")
    print(answer)
    print("-" * 80)`),

  md(`## 11. Prueba especifica de memoria

La segunda pregunta depende de lo hablado en la primera. Si la memoria funciona, el agente entendera que "entonces" se refiere a la relacion entre dinosaurios y aves.`),

  code(`thread_id = "prueba_memoria"

q1 = "Explicame la relacion entre dinosaurios y aves."
print("Usuario:", q1)
print("Asistente:", ask(q1, thread_id=thread_id))

q2 = "Entonces, todos los dinosaurios se extinguieron?"
print("\\nUsuario:", q2)
print("Asistente:", ask(q2, thread_id=thread_id))`),

  md(`## 12. Celda interactiva de chat

Ejecuta esta celda para hablar con el agente. Escribe \`salir\` para terminar.`),

  code(`thread_id = "chat_interactivo"

while True:
    question = input("Tu: ")
    if question.strip().lower() in {"salir", "exit", "quit"}:
        print("Chat finalizado.")
        break
    answer = ask(question, thread_id=thread_id)
    print("\\nAsistente:", answer)
    print()`),

  md(`## 13. Respuestas esperadas para la presentacion

Resumen orientativo de lo que deberia aparecer en la demo:

| Pregunta | Respuesta documentada esperada |
|---|---|
| Que es un dinosaurio? | Definicion apoyada en los PDFs y distincion frente a otros animales prehistoricos. |
| Periodos | Triasico, Jurasico y Cretacico si el contexto recuperado lo permite. |
| Alimentacion | Distincion entre dietas y ejemplos generales segun los recursos. |
| Huellas | Pueden aportar informacion sobre movimiento, comportamiento o tamano aproximado. |
| Aves | Explicar relacion evolutiva entre dinosaurios y aves segun los recursos. |
| Memoria | La pregunta de seguimiento debe matizar la extincion usando el turno anterior. |`),
];

const notebook = {
  cells,
  metadata: {
    kernelspec: {
      display_name: "Python 3",
      language: "python",
      name: "python3",
    },
    language_info: {
      name: "python",
      version: "3.11",
      mimetype: "text/x-python",
      codemirror_mode: { name: "ipython", version: 3 },
      pygments_lexer: "ipython3",
      nbconvert_exporter: "python",
      file_extension: ".py",
    },
  },
  nbformat: 4,
  nbformat_minor: 5,
};

const out = path.join(notebookDir, "asistente_experto_gemini_rag_langgraph.ipynb");
fs.writeFileSync(out, JSON.stringify(notebook, null, 2), "utf8");
console.log(out);
