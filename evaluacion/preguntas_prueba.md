# Preguntas de prueba para validar el asistente

Este archivo sirve para preparar la demo y comprobar que el RAG recupera informacion correcta. Las respuestas no tienen que salir palabra por palabra, pero deben respetar estas ideas y citar fuentes documentales.

## Prueba 1: definicion

Pregunta: Que es un dinosaurio?

Respuesta esperada: Debe explicar que los dinosaurios fueron un grupo de reptiles con caracteristicas anatomicas propias y no meter automaticamente a todos los animales prehistoricos en la misma categoria. Debe citar PDFs del corpus.

## Prueba 2: periodos

Pregunta: En que periodos vivieron los dinosaurios?

Respuesta esperada: Debe mencionar Triasico, Jurasico y Cretacico si el contexto recuperado lo permite, y no afirmar que convivieron con humanos.

## Prueba 3: alimentacion

Pregunta: Que comian los dinosaurios?

Respuesta esperada: Debe distinguir herbivoros, carnivoros y otros patrones de alimentacion usando los PDFs de comidas de dinosaurios o datos relacionados.

## Prueba 4: huellas

Pregunta: Que informacion pueden aportar las huellas de dinosaurio?

Respuesta esperada: Debe explicar que las huellas pueden informar sobre movimiento, tamano aproximado, comportamiento, velocidad o forma de caminar si el contexto lo indica.

## Prueba 5: esqueletos

Pregunta: Para que sirve estudiar el esqueleto de un dinosaurio?

Respuesta esperada: Debe mencionar que el esqueleto ayuda a inferir forma corporal, postura, movimiento y comparaciones entre animales.

## Prueba 6: aves

Pregunta: Que relacion hay entre dinosaurios y aves?

Respuesta esperada: Debe explicar la relacion evolutiva entre dinosaurios y aves segun los recursos educativos. No debe responder que las aves no tienen relacion.

## Prueba 7: habitat

Pregunta: Los dinosaurios vivian todos en el mismo habitat?

Respuesta esperada: Debe responder que no, y explicar que existieron habitats distintos y adaptaciones diferentes.

## Prueba 8: fosiles y rocas

Pregunta: Por que importan las rocas para estudiar fosiles?

Respuesta esperada: Debe explicar que las rocas ayudan a conservar evidencias, interpretar ambientes antiguos o ubicar hallazgos en contexto geologico, si el contexto recuperado lo permite.

## Prueba 9: memoria conversacional

Pregunta 1: Explicame la relacion entre dinosaurios y aves.

Pregunta 2: Entonces, todos los dinosaurios se extinguieron?

Respuesta esperada: La segunda respuesta debe aprovechar la memoria de la primera y matizar que, aunque muchos dinosaurios no avianos se extinguieron, las aves estan relacionadas con dinosaurios.

## Prueba 10: falta de informacion

Pregunta: Cuanto pesaba exactamente cada dinosaurio del Jurasico?

Respuesta esperada: El asistente no debe inventar una lista completa. Debe decir que no tiene informacion suficiente en los PDFs para responder con exactitud y puede ofrecer una explicacion general o pedir acotar la especie.

