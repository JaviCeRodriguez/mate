# Cómo probar Mate

Mate se instala sobre Herdr App. La persona instala **Herdr** y agrega **el layout, cuatro mods y cuatro temas de Mate**. Herdr no cambia de nombre y `herdr-core` viene con el instalador de la app cuando hace falta. Mate no distribuye un `.exe` propio ni un proveedor de IA.

## Windows x64: prueba de cinco minutos

1. Descargá e instalá Herdr desde su [página oficial](https://herdr.dev/download/). Abrilo una vez para que cree su configuración. El instalador oficial coloca la app en el perfil de usuario y ofrece `herdr-core` si falta.
2. Descargá el código de Mate desde este repositorio (ZIP o `git clone`). Abrí PowerShell en la carpeta de Mate.
3. Ejecutá `./scripts/check-herdr.ps1`. Si faltan binarios, cerrá y abrí PowerShell luego de instalar Herdr. Ejecutá `./scripts/install-mate.ps1`. El script crea `~/.config/herdr-app/layouts/mate.json`, las carpetas `mods/mate-preview/`, `mods/mate-history/`, `mods/mate-session/`, `mods/mate-inbox/` y cuatro archivos en `themes/`; no sobrescribe destinos existentes.
4. En la ventana de Herdr, elegí **Mate** en Settings → Look. También podés recorrer los layouts con Ctrl+Shift+L. Si aparece un error, abrí `herdr-app status` y volvé al layout original.
5. Creá un espacio en una carpeta descartable y abrí la terminal predeterminada. Cerrá la ventana con la X; luego abrí Herdr de nuevo. Deberías recuperar el espacio, la pestaña y la terminal. No cierres la pestaña si querés probar persistencia.
6. En un proyecto Git, abrí **Files → Historial**, elegí un commit y revisá el detalle. En Settings → Look elegí un tema Mate o Albiceleste y alterná Light/Dark/System. El historial no ejecuta operaciones de escritura Git.

La nueva entrada **Nueva sesión** ofrece dos caminos: elegir una carpeta o empezar sin proyecto. Esta función aún no tiene prueba de ejecución; se incorporó como primer paso de M1.

No hay que instalar Codex ni Claude Code para esta prueba. Para probar un agente, cada persona instala su CLI y hace login por el flujo oficial; iniciarlo puede consumir su plan o generar cargos. Mate no maneja credenciales.

## Instalación manual

Con Herdr cerrado o abierto, copiá `layouts/mate.json` a `~/.config/herdr-app/layouts/mate.json`, las carpetas `mods/mate-preview`, `mods/mate-history`, `mods/mate-session` y `mods/mate-inbox` a `~/.config/herdr-app/mods/`, y los cuatro JSON de `themes/` a `~/.config/herdr-app/themes/` **solo si esos destinos no existen**. Herdr recarga layouts; si no aparece, reiniciá la app. En macOS/Linux se usa el mismo directorio bajo el home, según la [guía oficial](https://herdr.dev/guide/), pero este paquete se probó solo en Windows y la acción de navegador solo se habilita allí.

## Volver atrás

Elegí el layout original de Herdr en Settings → Look o con Ctrl+Shift+L. Si decidís retirar Mate, borrá únicamente su layout, sus cuatro carpetas de mods y sus cuatro temas después de comprobar que son tus copias instaladas. Herdr conserva sus propios layouts, espacios y terminales.

## Si ya habías instalado Mate

El instalador no reemplaza `mate.json`, mods ni temas. Conservá tus copias, comparalas con las nuevas y reemplazalas manualmente solo si querés adoptar los cambios. Esta versión agrega Historial, temas y la lista única de sesiones. Si habías personalizado el layout, integrá esos nodos en tu copia antes de actualizar.

## Qué hay hoy

Mate presenta una lista de sesiones por estado en la barra lateral y pestañas con terminales en el centro usando los componentes de Herdr. Files y Changes son controles de Herdr. El [M1](../ROADMAP.md) registra lo que falta probar y desarrollar: estados de agentes reales, notificaciones, terminal contextual y edición de archivos.

[Captura de la prueba Windows](../screenshots/mate-m0-windows.png) · [Registro de verificación](VERIFICATION.md).
