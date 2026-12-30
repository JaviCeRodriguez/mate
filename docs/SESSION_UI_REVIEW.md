# Revisión de sesiones: T3 Code, Orca y Mate

Observado en las aplicaciones Windows el 30 de diciembre de 2026. Se usaron proyectos ya abiertos y no se enviaron mensajes ni se iniciaron agentes.

## T3 Code 0.1.18

- La barra izquierda agrupa hilos por proyecto, ofrece búsqueda y una acción de hilo nuevo. Cada tarjeta muestra proyecto, título y entorno. El estado de hilos terminados aparece aparte.
- En un hilo existente, la zona central separa mensaje de la persona, actividad plegable y respuesta. El compositor permanece abajo, con modelo, esfuerzo y permisos visibles junto al campo de texto. En un hilo nuevo, la pregunta contextual, tarjeta de entrada compacta y contexto de checkout/rama ocupan el centro sin ruido adicional.
- El panel derecho reúne entorno, checkout, editor, rama y cambios. El título del hilo aparece como ruta de navegación arriba. La terminal tiene un botón propio para mostrarse como panel secundario.
- En **About**, la versión 0.1.18 figuraba **Up to Date**.

## Orca 1.4.328

- La barra izquierda agrupa workspaces por proyecto. La barra superior usa pestañas cerrables para agente, archivo, vista previa y terminal. El panel de terminal ofrece editar título, dividir y cerrar. El botón `+` combina búsqueda de pestañas, archivos, URL y agentes con accesos directos a superficies.
- La nueva entrada **New** centra un compositor con selección de proyecto, agente y superficie de ejecución. El selector de Codex separa modelo, razonamiento y modo rápido, y permite elegir chat o terminal. Las acciones de terminal, navegador y archivo están cerca. La bienvenida nueva ofrece una vista **Threads** plana como alternativa a agrupar agentes por workspace.
- Orca descargó y aplicó automáticamente 1.4.328 durante la revisión. El cambio a la versión nueva se comprobó con `orca --version` y `orca status`.

## Mate y siguiente paso

Mate ya tenía lista de sesiones, estados, compositor inicial y panel de terminal administrado por Herdr. Esta iteración hizo legibles los títulos, separó cierre de archivo y volvió accesible la × desde pestañas y tarjetas. El cierre de un borrador mantiene el diálogo de descarte.

La siguiente pasada acercó el inicio a la referencia: título contextual, tarjeta compacta, selección visual de proyecto, agente, modelo y esfuerzo. Los modelos sugeridos de Codex son públicos; no equivalen al catálogo habilitado de la cuenta. Se agregó un selector real de permisos para Codex, con límites explicados en [ADR 012](adr/012-session-permissions.md). Se omitieron controles de adjuntos, menciones y comandos que Mate aún no ejecuta. Falta pulir el compositor para ventanas estrechas. Una conversación nativa con mensajes, actividad y respuestas como en T3 Code necesita datos estructurados y cancelación fiable del proveedor. La API de mods de Herdr usada por Mate solo expone paneles y estados de agentes, no una transcripción estructurada. Esa capacidad requiere un ADR propio, contratos y pruebas de cancelación antes de añadir cualquier proveedor. Hasta entonces, el chat posterior al primer mensaje permanece en el CLI oficial dentro de la terminal.

| Referencia observada | Estado en Mate | Próximo paso verificable |
| --- | --- | --- |
| T3: compositor introductorio y controles al lado del mensaje | Implementados para primer mensaje, con permisos Codex | Probar foco, recorte y teclado en ventanas estrechas |
| T3: mensajes, actividad plegable y contexto de sesión | CLI oficial en terminal; no hay transcripción propia | Contrato estructurado y cancelación del proveedor antes de UI nativa |
| Orca: pestañas de agente, terminal, archivo y documento | Barra Mate con cierre, títulos contextuales y superficies separadas | Persistir borradores y mejorar navegación entre muchas pestañas |
| Orca: búsqueda global desde `+` y chat/terminal a elección | Menú Chat/Terminal y preferencia en Settings; chat posterior en CLI | Diseñar búsqueda de pestañas/archivos y una superficie de chat verificable |
