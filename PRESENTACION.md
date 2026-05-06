# Guion de presentacion oral - 5 a 10 minutos

## 1. Introduccion breve

Este proyecto es un asistente experto en dinosaurios y paleontologia divulgativa. La idea es que una persona pueda hacer preguntas sobre dinosaurios, fosiles, alimentacion, huellas, habitats, periodos geologicos y relacion con las aves.

El asistente no responde solo con conocimiento general de Gemini. Usa RAG: primero busca informacion en PDFs educativos del Natural History Museum y luego genera una respuesta apoyada en esos fragmentos.

## 2. Dominio y documentos

El dominio elegido es dinosaurios porque permite una demo clara y visual. Tambien es un tema donde hay confusiones frecuentes, por ejemplo pensar que todos los animales prehistoricos eran dinosaurios o que todos vivieron a la vez.

La base documental esta formada por 10 PDFs:

- Ficha general de dinosaurios.
- Linea temporal de dinosaurios.
- Actividad para descubrir un dinosaurio.
- Esqueleto de dinosaurio.
- Alimentacion de dinosaurios.
- Habitats de dinosaurios.
- Huellas y rastros.
- Recursos de Dippy sobre bosque jurasico.
- Recursos de Dippy sobre aves.
- Recursos de Dippy sobre rocas y fosiles.

## 3. Arquitectura tecnica

El pipeline sigue estos pasos:

1. Carga de PDFs desde `data/pdfs`.
2. Extraccion de texto con `PyPDFLoader`.
3. Segmentacion en chunks con `RecursiveCharacterTextSplitter`.
4. Creacion de embeddings con Gemini Embeddings.
5. Indexacion en ChromaDB.
6. Recuperacion de los chunks mas relevantes para cada pregunta.
7. Generacion de respuesta con Gemini.
8. Orquestacion con LangGraph.
9. Memoria conversacional con `InMemorySaver` y `thread_id`.

## 4. Prompt del sistema

El system prompt define que el asistente debe responder en espanol, de forma clara y didactica. Tambien limita el comportamiento: no puede inventar especies, fechas ni conclusiones cientificas si no estan en los documentos.

Esto es importante porque el objetivo del RAG es responder con la base documental, no improvisar.

## 5. Demo recomendada

Ejecutar el notebook en orden hasta la funcion `ask`.

Preguntas para mostrar:

1. Que es un dinosaurio?
2. En que periodos vivieron los dinosaurios?
3. Que comian los dinosaurios?
4. Que informacion pueden aportar las huellas de dinosaurio?
5. Que relacion hay entre dinosaurios y aves?

Para demostrar memoria:

1. Explicame la relacion entre dinosaurios y aves.
2. Entonces, todos los dinosaurios se extinguieron?

La segunda pregunta depende de la primera. Si el agente mantiene memoria, entiende que "entonces" se refiere a la relacion entre aves y dinosaurios.

## 6. Cierre

El proyecto cumple el MVP porque incluye mas de tres documentos PDF, Gemini Embeddings, ChromaDB, RAG, LangGraph, memoria conversacional, system prompt documentado, cinco preguntas de ejemplo, preguntas de evaluacion y una celda interactiva. Ademas incluye una interfaz local en Streamlit como bonus.

