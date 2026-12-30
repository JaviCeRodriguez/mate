# Punto de partida de M1 en Windows

Observado con Herdr App 0.1.21 y el layout Mate, 29 de diciembre de 2026. Son capacidades de Herdr, no implementaciones propias de Mate.

| Pedido | Estado actual | Evidencia y siguiente paso |
| --- | --- | --- |
| Sesiones por estado | Mate muestra una lista única con atención, en curso, finalizadas y archivadas, más búsqueda, filtro e ícono/nombre de agente. | Se comprobó con dos espacios, archivo/restauración y estados simulados. Falta observar los estados con un agente real; [ADR 007](adr/007-session-inbox.md). |
| Sesión con/sin proyecto | `space.new` acepta carpeta opcional. Mate abre un borrador central en el proyecto local activo y deja cambiarlo. | Se observó el borrador con Mate y Sin proyecto; falta probar el selector de carpeta y el lanzamiento de un agente real. [ADR 008](adr/008-session-composer-and-tabs.md). |
| Aviso al terminar | La bienvenida y la guía de Herdr describen avisos para agentes. | No se probó ningún evento de agente. No prometer notificación Mate todavía. |
| Terminal contextual | La terminal ya vive dentro de la ventana. `pane.split:right` abrió `t2` en el mismo directorio que `t1`; `keys.json` vincula `Ctrl+Shift+O` a esa acción. | Falta prueba manual del atajo y evaluación de UX. |
| Explorador y edición | Files listó los cinco archivos de Tierra–Luna y abrió `app.js` en vista previa. El mod crea `EditorState` con `readonly: true`. | Implementar edición propia con límites y guardado seguro. |
| Contribuciones Git | Mate ya incorpora un grafo de solo lectura con hasta 100 commits, ramas y merges, además de autor, fecha, mensaje completo y enlace seguro cuando hay referencia remota. | Falta paginación y diff por archivo; [ADR 004](adr/004-git-history.md). |
| Vista previa HTML | Files muestra código, no una página interactiva. Los mods de Herdr 0.1.21 no pueden crear un WebView. Mate ya muestra una acción para abrir el `index.html` del espacio local en el navegador predeterminado de Windows. | Mod e instalador comprobados; falta el clic manual y la confirmación visual del navegador. Para incrustarlo, evaluar componente nativo o proceso externo con límites claros. |

La [receta Herdr T3 de JinJieBeWater](https://github.com/JinJieBeWater/herdr-t3/blob/main/RECIPE.md) sirve como referencia de navegación y atención; Mate no la instala ni depende de ella.
