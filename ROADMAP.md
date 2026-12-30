# Roadmap

Revisado el 29 de diciembre de 2026. Hacemos una capacidad por vez. `[x]` indica evidencia concreta en [verificación](docs/VERIFICATION.md); no implica paridad con Herdr ni pruebas en otros sistemas.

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

1. **Sesiones y atención.** La barra lateral reúne espacios y agentes en una lista de sesiones agrupada en **Necesitan atención**, **En curso**, **Finalizadas** y **Archivadas**. Muestra varias carpetas, admite sesiones sin proyecto y permite archivar/restaurar sin cerrar la terminal. Se comprobó con dos espacios y con estados simulados; falta observar el cambio de estado con un agente real y evaluar notificaciones. **Nueva sesión** sigue sin prueba directa desde su diálogo. Ver [ADR 006](docs/adr/006-new-session.md) y [ADR 007](docs/adr/007-session-inbox.md).
2. **Terminal contextual.** `pane.split:right` ya abrió una segunda terminal en la carpeta del proyecto y el atajo `Ctrl+Shift+O` está configurado para esa acción. Falta comprobar el atajo manualmente y decidir si conviene una forma propia de abrir/cerrar el panel.
3. **Archivos.** Files ya se probó con el proyecto Tierra–Luna: lista archivos y abre una vista previa de código de solo lectura. Construir la edición de texto con guardado, límite de tamaño y detección de cambios externos como una mejora propia.
4. **Contribuciones Git.** Ya hay una primera vista de solo lectura con DAG real, ramas, merges y detalle de autor, fecha, mensaje y enlace a commits alcanzables desde referencias de `origin`. Se verificó con un repositorio fixture y en Herdr. Quedan paginación más allá de 100 commits y diff de archivos por commit. Ver [ADR 004](docs/adr/004-git-history.md).
5. **Vista previa web.** La primera acción abre `index.html` de la carpeta activa en el navegador predeterminado de Windows, tras un clic y una validación de archivo normal. Falta comprobar el clic en la ventana y ampliar la elección a otros HTML si resulta útil. Una vista interactiva dentro de Mate requiere un componente nativo o un proceso de navegador integrado: los mods de Herdr 0.1.21 no exponen WebView. Ver [ADR 003](docs/adr/003-web-preview.md).

Cada capacidad necesita una prueba manual en Windows, límites de archivos/procesos revisados y un ADR si cambia la arquitectura. Los mods futuros se comprueban con `herdr-app check` y en la ventana.

**Sistema visual.** Cuatro temas seleccionables Mate/Albiceleste, claro/oscuro, ya se distribuyen con el layout. La pareja Mate sigue la apariencia del sistema; hay pruebas de contraste y revisión visual en Windows. Ver [sistema de diseño](docs/DESIGN_SYSTEM.md) y [ADR 005](docs/adr/005-mate-themes.md). Queda revisar Albiceleste oscuro y pulir controles, tamaños y foco con uso real.

## Después de M1

- Mejoras visuales de Mate, accesibilidad y compatibilidad macOS/Linux.
- Evaluar mods y layouts de la galería uno por uno, leyendo archivos y permisos antes de instalarlos.
- Para cada proveedor nuevo: documentar autenticación y permisos oficiales, y pasar pruebas de cancelación con mocks. Sin inferencia paga automática, extracción de tokens ni aprobaciones persistentes.
