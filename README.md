# Asistente Experto en Dinosaurios con Gemini, RAG y LangGraph

Proyecto final de IA Generativa: asistente experto en dinosaurios y paleontologia divulgativa usando PDFs del Natural History Museum como base de conocimiento.

El sistema responde preguntas usando RAG: primero recupera fragmentos relevantes de los PDFs, indexados en ChromaDB con Gemini Embeddings, y despues Gemini genera la respuesta. El flujo esta orquestado con LangGraph y mantiene memoria conversacional por `thread_id`.

## Dominio elegido

El dominio elegido es dinosaurios para estudiantes y personas curiosas. Es un buen caso para RAG porque hay que distinguir entre conceptos parecidos: dinosaurios, reptiles prehistoricos no dinosaurios, fosiles, huellas, alimentacion, habitat, esqueletos, aves y periodos geologicos.

El asistente debe apoyarse en documentos, no contestar solo con conocimiento general del modelo.

## Base documental

Los PDFs estan en `data/pdfs/`. Se han descargado recursos educativos del Natural History Museum:

- `01_dinosaur_facts.pdf`
- `02_dinosaur_timeline.pdf`
- `03_discover_a_dinosaur.pdf`
- `04_dinosaur_skeleton.pdf`
- `05_dinosaur_dinners.pdf`
- `06_dinosaur_habitats.pdf`
- `07_dinosaur_trackways.pdf`
- `08_adventures_with_dippy_jurassic_forest.pdf`
- `09_adventures_with_dippy_big_bird_watch.pdf`
- `10_adventures_with_dippy_secrets_of_rocks.pdf`

Tambien se incluye `data/fuentes_pdf.md` con las URLs de origen.

## Instalacion

1. Crear y activar un entorno virtual:
Cambiar el nombre del archivo ".venv.example" a ".venv"

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Si `python` no esta disponible, prueba con:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
```

2. Instalar dependencias:

```powershell
pip install -r requirements.txt
```

3. Crear archivo `.env` a partir de `.env.example`:

```powershell
copy .env.example .env
```

4. Editar `.env` y poner la API key de Gemini:

```env
GEMINI_API_KEY=poner tu apikey
GEMINI_MODEL=gemini-2.5-flash-lite
GEMINI_EMBEDDING_MODEL=models/gemini-embedding-2
RAG_CHUNK_SIZE=2200
RAG_CHUNK_OVERLAP=300
RAG_INDEX_BATCH_SIZE=1
RAG_INDEX_BATCH_SLEEP=1.5
```

## Streamlit

Se incluye una interfaz local sencilla como bonus:

```powershell
streamlit run streamlit_app.py
```

La app usa los mismos PDFs, ChromaDB, Gemini y memoria de conversacion dentro de la sesion de Streamlit.

## System prompt

El prompt del agente esta definido en el notebook y en `streamlit_app.py`. Version resumida:

```text
Eres un asistente experto en dinosaurios y paleontologia divulgativa. Responde en espanol claro y didactico. Usa solo el contexto recuperado de los PDFs y la conversacion. Si no hay informacion suficiente, dilo. No inventes especies, fechas, conclusiones cientificas ni datos no documentados. Diferencia dinosaurios de otros reptiles prehistoricos. Cita las fuentes documentales usadas.
```

## Justificacion del prompt

El prompt fuerza al asistente a comportarse como experto divulgativo y no como un generador libre. Esto es importante porque en dinosaurios hay muchas confusiones comunes: no todos los animales prehistoricos son dinosaurios, no todos vivieron al mismo tiempo y no convivieron con humanos. Tambien se le exige citar fuentes para demostrar que la respuesta procede del RAG.

## Preguntas de demo sugeridas

- Que es un dinosaurio?
- En que periodos vivieron los dinosaurios?
- Que comian los dinosaurios?
- Que informacion pueden aportar las huellas?
- Que relacion hay entre dinosaurios y aves?
- Antes hablaste de aves, entonces todos los dinosaurios se extinguieron?

## Archivos de apoyo

- `evaluacion/preguntas_prueba.md`: preguntas de prueba con respuestas esperadas.
- `data/fuentes_pdf.md`: fuentes de los PDFs.

