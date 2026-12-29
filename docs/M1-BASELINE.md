# Punto de partida de M1 en Windows

Observado con Herdr App 0.1.21 y el layout Mate, 29 de diciembre de 2026. Son capacidades de Herdr, no implementaciones propias de Mate.

| Pedido | Estado actual | Evidencia y siguiente paso |
| --- | --- | --- |
| Sesiones por estado | Herdr tiene espacios, pestañas y estados `working`, `blocked`, `done`, `idle`; el panel Agents de Mate usa el mod oficial. | La terminal local no reporta estados de agente. Falta una prueba con simulador o agente voluntario y decidir una vista por estado propia. |
| Sesión con/sin proyecto | `space.new` acepta carpeta opcional. | Se probó con `D:\proyectos\mate`; falta probar sin carpeta desde la UI. |
| Aviso al terminar | La bienvenida y la guía de Herdr describen avisos para agentes. | No se probó ningún evento de agente. No prometer notificación Mate todavía. |
| Terminal contextual | La terminal ya vive dentro de la ventana. `pane.split:right` abrió `t2` en el mismo directorio que `t1`; `keys.json` vincula `Ctrl+Shift+O` a esa acción. | Falta prueba manual del atajo y evaluación de UX. |
| Explorador y edición | Files listó los cinco archivos de Tierra–Luna y abrió `app.js` en vista previa. El mod crea `EditorState` con `readonly: true`. | Implementar edición propia con límites y guardado seguro. |
| Contribuciones Git | Mate ya incorpora un grafo de solo lectura con hasta 100 commits, ramas y merges, además de autor, fecha, mensaje completo y enlace seguro cuando hay referencia remota. | Falta paginación y diff por archivo; [ADR 004](adr/004-git-history.md). |
| Vista previa HTML | Files muestra código, no una página interactiva. Los mods de Herdr 0.1.21 no pueden crear un WebView. Mate ya muestra una acción para abrir el `index.html` del espacio local en el navegador predeterminado de Windows. | Mod e instalador comprobados; falta el clic manual y la confirmación visual del navegador. Para incrustarlo, evaluar componente nativo o proceso externo con límites claros. |

La [receta Herdr T3 de JinJieBeWater](https://github.com/JinJieBeWater/herdr-t3/blob/main/RECIPE.md) sirve como referencia de navegación y atención; Mate no la instala ni depende de ella.
