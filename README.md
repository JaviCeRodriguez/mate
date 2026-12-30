# Mate 🧉

Mate es un **layout y un conjunto pequeño de mods para la app oficial de Herdr**. No tiene ejecutable propio: Herdr aporta la ventana, los espacios y las terminales persistentes; Mate agrega una lista de sesiones por estado, navegación por archivos, historial Git de solo lectura, apertura de HTML en Windows y cuatro temas. La instalación no pisa configuraciones existentes.

La barra lateral incluye **Nueva sesión**, **Agregar proyecto**, búsqueda y filtro. El compositor central deja elegir un proyecto local, un agente instalado, un modelo y esfuerzo, y escribir el primer mensaje. **Iniciar sesión** abre el CLI del agente en una terminal de Herdr. Las sesiones se agrupan en **Necesitan atención**, **En curso**, **Finalizadas** y **Archivadas**; archivar conserva la terminal.

## Probar Mate en Windows

1. Instalá la [app oficial de Herdr](https://herdr.dev/download/) (Windows x64). Su instalador también configura `herdr-core` si hace falta. Abrila una vez.
2. Descargá este repositorio o clonalo con Git. Desde su carpeta, ejecutá en PowerShell `./scripts/check-herdr.ps1` y luego `./scripts/install-mate.ps1`.
3. En Herdr, elegí **Mate** en Settings → Look, o recorré los layouts con Ctrl+Shift+L.
4. Creá un espacio en una carpeta de prueba y abrí una terminal. Cerrá **la ventana** y volvé a abrir Herdr: la terminal debería seguir allí. Cerrar la pestaña o terminar el proceso es distinto.

El recorrido completo, con alternativa manual y límites de la prueba, está en [Cómo probar Mate](docs/TRY_MATE.md). Para el flujo básico no necesitás Codex, Claude ni una cuenta de inferencia. Si querés ejecutar un agente, lo instalás y autenticás por su canal oficial.

## Estado

M0 se verificó localmente en Windows x64 con Herdr App 0.1.21 y `hc` 0.1.23: el layout cargó sin errores, abrió PowerShell en este proyecto y recuperó la terminal tras cerrar y reabrir la ventana. [Evidencia y límites](docs/VERIFICATION.md) · [Captura](screenshots/mate-m0-windows.png).

Para una prueba con archivos reales, usá el [proyecto Tierra–Luna](examples/tierra-luna/README.md). Al probarlo detectamos y corregimos que el botón Files necesitaba los bloques de panel en el layout Mate. [Captura de Mate con el proyecto abierto](screenshots/mate-tierra-luna-windows.png).

En Windows, abrí el panel Files del espacio Tierra–Luna y pulsá **Abrir index.html en navegador** para usar el navegador predeterminado. Esta acción está implementada y validada con pruebas de archivo; falta confirmar el clic manual en la ventana.

En el mismo panel, **Historial** muestra el grafo de commits del repositorio abierto. Elegí un commit para ver autor, fecha y descripción; si figura en una referencia remota, aparece el enlace al commit. En **Settings → Look → Theme** podés elegir Mate o Albiceleste, claro u oscuro. [Sistema de diseño](docs/DESIGN_SYSTEM.md).

El `+` de la barra superior abre una pestaña de chat, terminal, archivos, cambios, comparación con una rama local o documento de texto vacío. El documento se guarda con un nombre nuevo en la carpeta del proyecto, sin reemplazar archivos existentes. [Alcance y límites](docs/adr/008-session-composer-and-tabs.md).

El [roadmap](ROADMAP.md) separa lo que Herdr ya ofrece de las mejoras propias que queremos construir en M1. El [ADR 001](docs/adr/001-herdr-foundation.md) registra el reinicio y el [ADR 002](docs/adr/002-mate-layout-package.md) el formato de este primer paquete. Mate es independiente de Herdr y no redistribuye sus binarios.

## Desarrollo

La landing estática usa Node.js 22+ sin dependencias: `npm run build` y `npm test`. En Windows, `./scripts/test-install-mate.ps1` prueba que la instalación copia layout, mods y temas sin sobrescribir destinos existentes. Ninguna de estas pruebas inicia agentes ni inferencia.
