# Roadmap

Revisado el 30 de diciembre de 2026. Hacemos una capacidad por vez. `[x]` indica evidencia concreta en [verificación](docs/VERIFICATION.md); no implica paridad con Herdr ni pruebas en otros sistemas.

## M0 — Mate para probar sobre Herdr (Windows)

- [x] Retirar el prototipo anterior de escritorio y conservar la landing mínima.
- [x] Definir Mate como un layout instalable sobre la app y el core oficiales de Herdr; registrar ADRs.
- [x] Dar pasos explícitos de instalación y desinstalación, sin sobreescribir configuración del usuario.
- [x] Probar el instalador en una carpeta aislada, incluido el rechazo de sobrescritura.
- [x] Instalar Herdr App 0.1.21 y `hc` 0.1.23 por el canal oficial en Windows x64.
- [x] Cargar Mate sin errores, abrir una terminal PowerShell en un proyecto, cerrar la ventana y recuperar la misma terminal al reabrirla.
- [x] Guardar versiones, resultados y una captura local sin datos sensibles.

M0 está completo **para este flujo en Windows x64**. Otros sistemas y agentes autenticados no se probaron.

## M1 — Flujo de trabajo por proyectos

Primero verificar lo que ya trae Herdr 0.1.21 en el layout Mate, luego implementar solo los huecos comprobados. No copiar el layout de JinJieBeWater ni asumir que sus funciones son nuestras.

1. **Sesiones y atención.** La barra lateral reúne espacios y agentes por estado, con búsqueda, filtro de proyecto, nombre/ícono del agente y Settings explícito. **Nueva sesión** abre un compositor introductorio compacto con proyecto local o **No project**, agente instalado, modelo seleccionable, esfuerzo y primer mensaje. Codex muestra cuatro modelos publicados y el predeterminado; los demás agentes usan su predeterminado hasta contar con un catálogo oficial. Codex tiene una primera transcripción nativa y persistente basada en app-server; se verificaron el mod y su UI sin inferencia real. Los demás agentes continúan en su CLI. Faltan prueba autenticada del puente, avisos propios, catálogos por cuenta, revisión de foco y ventanas estrechas. Ver [revisión de interfaces](docs/SESSION_UI_REVIEW.md), [ADR 007](docs/adr/007-session-inbox.md), [ADR 008](docs/adr/008-session-composer-and-tabs.md), [ADR 010](docs/adr/010-review-and-locale-surfaces.md), [ADR 011](docs/adr/011-compact-composer-model-choices.md) y [ADR 014](docs/adr/014-native-codex-chat.md).
2. **Terminal contextual.** `pane.split:right` ya abrió una segunda terminal en la carpeta del proyecto y el atajo `Ctrl+Shift+O` está configurado para esa acción. Falta comprobar el atajo manualmente y decidir si conviene una forma propia de abrir/cerrar el panel.
3. **Archivos.** Files ya se probó con el proyecto Tierra–Luna: lista archivos y abre una vista previa de código de solo lectura. Construir la edición de texto con guardado, límite de tamaño y detección de cambios externos como una mejora propia.
4. **Contribuciones Git.** Ya hay una primera vista de solo lectura con DAG real, ramas, merges y detalle de autor, fecha, mensaje y enlace a commits alcanzables desde referencias de `origin`. Se verificó con un repositorio fixture y en Herdr. Quedan paginación más allá de 100 commits y diff de archivos por commit. Ver [ADR 004](docs/adr/004-git-history.md).
5. **Vista previa web.** La primera acción abre `index.html` de la carpeta activa en el navegador predeterminado de Windows, tras un clic y una validación de archivo normal. Falta comprobar el clic en la ventana y ampliar la elección a otros HTML si resulta útil. Una vista interactiva dentro de Mate requiere un componente nativo o un proceso de navegador integrado: los mods de Herdr 0.1.21 no exponen WebView. Ver [ADR 003](docs/adr/003-web-preview.md).
6. **Pestañas.** El botón `+` abre chat, terminal, Files, Changes, diff contra una rama local o documento de texto vacío. Las terminales sin nombre ahora muestran número y carpeta; los agentes identificados muestran su nombre y carpeta. Se corrigió la × y se agregó cierre desde la lista lateral; se probó el cierre de una terminal local inactiva. Ver [ADR 009](docs/adr/009-contextual-tab-titles-and-close.md). Faltan atajos, persistencia de borradores y compatibilidad remota.

Cada capacidad necesita una prueba manual en Windows, límites de archivos/procesos revisados y un ADR si cambia la arquitectura. Los mods futuros se comprueban con `herdr-app check` y en la ventana.

**Sistema visual.** Cuatro temas seleccionables Mate/Albiceleste, claro/oscuro, ya se distribuyen con el layout. La pareja Mate sigue la apariencia del sistema; hay pruebas de contraste y revisión visual en Windows. Ver [sistema de diseño](docs/DESIGN_SYSTEM.md) y [ADR 005](docs/adr/005-mate-themes.md). Queda revisar Albiceleste oscuro y pulir controles, tamaños y foco con uso real.

**Comparación y lenguaje.** La comparación local de solo lectura ya lista archivos y conteos completos, con detalle por archivo, hunks y líneas numeradas; los diffs de archivo muy grandes se truncan con aviso. Mate muestra inglés por defecto y permite español desde Settings para sus propias vistas. Las pantallas nativas de Herdr conservan su idioma; falta probar la UI a fondo en ventanas estrechas, con teclado y en temas oscuros. Ver [ADR 010](docs/adr/010-review-and-locale-surfaces.md).

**Permisos al iniciar.** El compositor permite elegir para Codex la configuración de su CLI, solo lectura o escritura en el proyecto. La escritura requiere proyecto local; las opciones explícitas usan aprobación `on-request` y rechazan argumentos de permisos incompatibles. Se comprobó el selector sin iniciar inferencia y se probaron argumentos y cancelación con mocks. Faltan verificación de un lanzamiento real con cuenta autenticada y modos propios de otros agentes. Ver [ADR 012](docs/adr/012-session-permissions.md).

**Entrada de nueva sesión.** El lápiz abre el compositor por defecto; la flecha ofrece chat o terminal. Settings permite usar terminal o preguntar siempre como acción del lápiz. Terminal solicita proyecto y agente instalado antes de abrir su CLI; no exige escribir un comando. Se verificaron los tres modos de Settings. Desde cero espacios, abrir Chat ahora muestra el compositor sin crear una shell; la shell inicial solo se crea detrás de la vista al enviar y se cierra antes de mostrar las pestañas. Codex continúa en una pestaña de chat nativo; falta probar el primer turno autenticado y su aprobación real. Ver [ADR 013](docs/adr/013-new-session-surface-choice.md) y [ADR 014](docs/adr/014-native-codex-chat.md).

**Ajustes visuales pendientes:** revisar las tarjetas con estados reales de agentes, el foco y los atajos de teclado, los tamaños en ventanas estrechas, la vista de archivos nativa y la continuidad visual de sus vistas previas. Repetir la revisión en tema oscuro y Albiceleste antes de considerar cerrada la UI de M1.

## Después de M1

- Pulir la vista de archivos nativa de Herdr o sustituirla por un explorador propio con edición segura; accesibilidad y compatibilidad macOS/Linux.
- Evaluar mods y layouts de la galería uno por uno, leyendo archivos y permisos antes de instalarlos.
- Para cada proveedor nuevo: documentar autenticación y permisos oficiales, y pasar pruebas de cancelación con mocks. Sin inferencia paga automática, extracción de tokens ni aprobaciones persistentes.
