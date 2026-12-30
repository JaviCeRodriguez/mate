# ADR 007 — Lista única de sesiones

Estado: implementado y verificado localmente en Windows, 29 de diciembre de 2026.

## Decisión

Mate sustituye las secciones separadas Spaces y Agents del lateral por **Sesiones**. Cada pestaña de terminal, agente o borrador de chat aparece una vez, con el nombre del proyecto, el título de la pestaña o del agente, su estado y la rama si existe. Las pestañas utilitarias como Files, Changes, comparación y documentos permanecen en la barra superior, fuera de la lista de sesiones. Las sesiones se agrupan en **Necesitan atención** (`blocked`), **En curso** (`working`, `idle` o terminal sin agente), **Finalizadas** (`done`) y **Archivadas** (`settled`). Una sesión bloqueada vuelve a atención aunque estuviera archivada.

La organización se inspira en [Herdr T3 de JinJieBeWater](https://herdr.dev/layouts/JinJieBeWater/herdr-t3/). La implementación es propia de Mate; no instala ni copia ese layout. La entrada **Nueva sesión** permanece arriba de la lista y usa el flujo descrito en [ADR 006](006-new-session.md).

## Persistencia y límites

Archivar llama a `tab.settle` y restaurar a `tab.unsettle`, comandos de Herdr que conservan la pestaña y su terminal. Mate recuerda en almacenamiento local las pestañas que informaron `done`, porque Herdr puede volver a mostrarlas como `idle` después de mirarlas. Una nueva actividad `working` o `blocked` quita esa marca. Las marcas se eliminan al desaparecer la pestaña.

Mate lee `spaces()`, `agents()` y `home()` de Herdr. No lee archivos del proyecto, no inspecciona procesos ni lanza agentes para construir la lista. Seleccionar una fila usa `space.select` y `tab.select`. Los estados dependen de lo que Herdr reporte; **Finalizadas** indica el último estado `done` observado y no afirma que el proceso haya terminado. La terminal local se muestra **Sin agente**. No hay notificación propia ni prueba de estados con un proveedor autenticado.
