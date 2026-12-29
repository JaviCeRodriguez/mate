# Mate 🧉

Mate vuelve a empezar como una capa pequeña sobre [Herdr](https://herdr.dev/). Por ahora la base usable es la app oficial de Herdr y `herdr-core` (`hc`): espacios, pestañas y terminales persistentes. Este repositorio contiene el plan, una landing sencilla y una comprobación local de instalación. Todavía no hay mods, layouts propios ni integración de agentes desarrollada por Mate.

## Empezar en Windows

1. Instalá Herdr siguiendo la [descarga oficial](https://herdr.dev/download/) y comprobá que `herdr-app` y `hc` estén disponibles en la terminal. No ejecutes instaladores copiados de este repo.
2. En PowerShell, desde este repo, ejecutá `./scripts/check-herdr.ps1`.
3. Abrí `herdr-app`. Creá un espacio y una pestaña con un programa local, por ejemplo PowerShell. Cerrá y volvé a abrir la ventana para comprobar que la terminal sigue disponible. El comportamiento de persistencia es una capacidad de Herdr; Mate aún no lo validó en este equipo.
4. Si querés iniciar Codex o Claude Code, instalalos y autenticalos con sus herramientas oficiales. Lanzarlos es una acción explícita tuya y puede consumir tu plan o generar cargos según el proveedor.

La guía oficial explica los [espacios, agentes, layouts y mods](https://herdr.dev/guide/). `hc` también puede usarse sin la ventana; su [documentación](https://herdr.dev/core/) muestra `hc run`, `hc ls` y `hc attach`. No hace falta tocar credenciales para usar la base.

## Este repo

- `ROADMAP.md`: pasos pequeños y criterios de aceptación.
- `docs/adr/001-herdr-foundation.md`: decisión técnica del reinicio.
- `docs/RESEARCH.md`: observaciones acotadas de la guía y galería de Herdr.
- `web/`: landing estática. `npm run build` y `npm test` no requieren instalar dependencias.

La base local todavía no se probó con los binarios de Herdr porque no están disponibles en este equipo. No se instalaron binarios ni se ejecutó ningún agente.
