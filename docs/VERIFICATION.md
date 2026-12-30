# Verificación local

## M0, Windows x64 — 29 de diciembre de 2026

- Herdr App **0.1.21** y `hc` **0.1.23** instalados mediante los scripts oficiales de `releases.herdr.dev`, después de revisar su alcance. El instalador verifica SHA-256 de los paquetes. No se instaló ni inició ningún CLI de agente.
- `./scripts/test-install-mate.ps1`: instalación de `mate.json` en carpeta de prueba y rechazo de sobrescritura correctos.
- `./scripts/install-mate.ps1`: copió el layout al directorio de configuración de Herdr sin tocar otros archivos.
- `herdr-app do layout.switch --name mate` y `herdr-app status`: layout `mate`, sin errores.
- `herdr-app do space.new` creó un espacio en `D:\proyectos\mate` con PowerShell 7 y una terminal `t1`.
- Se cerró la ventana de Herdr. `hc ls --json` informó `t1` en estado `live`. Al reabrir la app, el mismo espacio, pestaña y prompt seguían visibles; `herdr-app status` volvió a informar `mate`, sin errores ni overlays.
- [Captura de la ventana recuperada](../screenshots/mate-m0-windows.png). Se revisó visualmente: muestra solo el nombre del proyecto y el prompt local, sin tokens ni conversaciones.
- `npm run build` y `npm test` validan la landing. No se hicieron pruebas de inferencia, notificaciones de agentes, reinicio del sistema, macOS o Linux.

La terminal abierta en la prueba queda a disposición del usuario en Herdr. Cerrar su pestaña o matar el proceso no formó parte de la prueba de persistencia.

## Primer inventario M1

`herdr-app do pane.split:right` abrió una segunda terminal `t2`. `hc ls --json` mostró `t1` y `t2` vivos en `D:\proyectos\mate`. La configuración instalada vincula `Ctrl+Shift+O` a `pane.split:right`; el atajo no se accionó manualmente. [Inventario y huecos](M1-BASELINE.md).

## Proyecto Tierra–Luna

El proyecto [Tierra–Luna](../examples/tierra-luna/README.md) se creó como fixture local sin dependencias ni red. `node --check examples/tierra-luna/app.js` y `node examples/tierra-luna/test.mjs` pasaron; la prueba cubre pausa inicial por movimiento reducido, reanudación y cambio de velocidad.

La primera prueba en la UI descubrió un fallo de Mate: el botón Files usaba `panel` y `panel-body`, ausentes del layout inicial. Se añadieron esos nodos según la estructura de la app Herdr 0.1.21 y una comprobación estructural en `scripts/verify-layout.mjs`. Con la copia local actualizada, Files listó los cinco archivos y abrió `app.js` en vista previa. `herdr-app status` no reportó errores. Tras cerrar la ventana, `hc ls --json` mantuvo `t3` vivo en `D:\proyectos\mate\examples\tierra-luna`; al reabrir Herdr volvieron el espacio, la terminal y Files. [Captura revisada](../screenshots/mate-tierra-luna-windows.png).

La escena HTML no se pudo inspeccionar en el navegador automatizado: su política bloqueó abrir `file://` y prohibió rutas indirectas para lograr la misma vista. El proyecto queda listo para que una persona abra `index.html` en su navegador y confirme el aspecto visual. La prueba de Mate y la prueba lógica de los controles sí están completas.

## Acción de navegador de M1

- `powershell -NoProfile -File scripts/test-open-preview.ps1`: validó un `index.html` normal y rechazó su ausencia y un directorio homónimo. La cuenta de Windows no permite crear un enlace simbólico de archivo para probar también ese rechazo.
- `powershell -NoProfile -File scripts/test-install-mate.ps1`, `npm test`, `npm run build` y `herdr-app check mods/mate-preview` pasaron.
- Se instaló la versión nueva del layout local únicamente después de comparar su hash con la copia del repositorio; no había un mod Mate existente que sobrescribir. `herdr-app check` sobre el mod instalado pasó y `herdr-app status` mostró layout `mate` sin errores.
- Se observó en la ventana Herdr el botón **Abrir index.html en navegador** sobre Files del proyecto Tierra–Luna. La apertura efectiva y el renderizado de la página en el navegador predeterminado quedan pendientes de un clic manual, por la restricción de la automatización para `file://`.

## Historial Git y temas de M1

- La [galería de Herdr](https://herdr.dev/gallery/) y el código de [Git Graph](https://github.com/rabeeh-ta/herdr-git-graph) se revisaron antes de adaptar su cálculo de carriles. El paquete Mate incluye su licencia MIT y no instala las acciones de escritura del mod original.
- `node scripts/test-history.mjs` creó un repositorio descartable con rama y merge; verificó padres, carriles, autor, asunto y construcción de URL. `herdr-app check mods/mate-history` pasó.
- En Herdr sobre el proyecto Tierra–Luna se abrió **Historial**. Como esa carpeta está dentro del repositorio Mate, la vista mostró commits, carriles, una bifurcación y el detalle de un commit seleccionado. `herdr-app status` no informó errores. La URL de un commit local sin publicar se retiró después de esta prueba: ahora el enlace se ofrece solo si una referencia remota local contiene el commit.
- `node scripts/test-themes.mjs` validó los cuatro JSON y contraste mínimo de 4,5:1 para los roles de texto probados. En Settings → Look aparecieron Mate y Albiceleste en las secciones clara y oscura. Se inspeccionaron las cuatro variantes en la ventana. La apariencia se devolvió a **System** y la configuración no conservó una selección manual de tema.
- `npm test` y `powershell -NoProfile -File scripts/test-install-mate.ps1` pasaron con layout, dos mods y cuatro temas. El instalador rechazó la sobrescritura de un layout o un tema existente antes de escribir.

## Nueva sesión

Se agregó la entrada visible y su diálogo para crear un espacio local con o sin carpeta. No se ejecutaron pruebas ni se accionó el flujo en Herdr, según el pedido del usuario. La evidencia anterior de M1 no cubre esta función.

## Lista de sesiones

- `npm test`, `powershell -NoProfile -File scripts/test-install-mate.ps1`, `herdr-app check mods/mate-inbox` y `git diff --check` pasaron. El fixture del modelo cubre `blocked`, `working`, `done`, sesión sin proyecto, archivo y conservación de la marca `done` tras volver a `idle`.
- En Herdr para Windows, la lista mostró **Mate** y **Sin proyecto** simultáneamente bajo **En curso**. [Captura revisada](../screenshots/mate-sessions-windows.jpg). `herdr-app status` informó layout `mate`, sin errores.
- Archivar la sesión sin proyecto la movió a **Archivadas** y la terminal siguió visible. Restaurar la devolvió a **En curso**. No se inició ningún agente ni inferencia.
- La prueba de estados `blocked`/`working`/`done` es simulada. La lista no demuestra aún notificaciones ni transición de un proveedor autenticado.

## Compositor y pestañas

- `npm test` cubrió construcción de argumentos de Codex y Claude, rechazo de proveedor no instalado/mensaje vacío, cancelación simulada sin lanzamiento, filtro de sesiones, límites de nombre de documento, creación con contenido esperado nulo y rechazo de ramas no enumeradas. `scripts/test-install-mate.ps1` comprobó la copia de ocho mods. `node --check` pasó para los scripts de mods.
- En Herdr App 0.1.21 para Windows se abrió **Nueva sesión** en una pestaña central del proyecto Mate. `knownAgents()` mostró Codex, OpenCode y Copilot instalados; seleccionar Codex mostró el campo de modelo y los niveles de esfuerzo. No se pulsó **Iniciar sesión**, para no iniciar inferencia.
- El `+` de la barra mostró seis opciones. Se abrieron **Comparar ramas**, **Documento nuevo** y **Archivos** como pestañas. La comparación listó ramas locales y mostró el diff contra `main`. Settings abrió desde el botón al pie del lateral.
- En un espacio descartable bajo `web/dist/`, **Documento nuevo** guardó `nota-prueba.txt` con cero bytes, como archivo vacío real. La interfaz mostró **Guardado** y se verificó el tamaño desde PowerShell. Luego se cerró únicamente ese espacio de prueba; el archivo quedó en la salida ignorada.
- No se probó el selector de carpetas ni el lanzamiento/autenticación de un agente. El compositor del primer mensaje desemboca en la terminal oficial del CLI; no hay transcripción de chat propia tras el envío.
- La pasada visual final en la ventana de Windows comprobó la cabecera Mate, búsqueda, tarjetas de tres líneas, compositor centrado con Codex seleccionado, iconos de pestañas y menú de seis opciones. Files, Changes, comparación y documento quedaron fuera de la lista de sesiones, pero siguieron en la barra de pestañas. [Captura del compositor](../screenshots/mate-composer-windows.jpg) y [captura del menú](../screenshots/mate-new-tab-windows.jpg). El explorador Files sigue siendo la vista nativa de Herdr y su estilo interno queda para otra iteración.

## Títulos y cierre de pestañas

- En Windows, la × anterior de `mate-tabbar` no cerraba una terminal inactiva. El manejador llamaba `stop_propagation` en el argumento del evento; gpui-kit lo ofrece en el contexto. Tras corregirlo, se cerró la terminal local inactiva y el contador de la lista pasó de seis a cinco sesiones.
- La barra y la lista lateral mostraron `Terminal 1 · mate` y `Terminal 2 · mate` según los paneles activos. El cierre nuevo desde la tarjeta de un borrador abrió el diálogo de descarte; **Cancelar** conservó la sesión. No se lanzó ningún agente.
- `npm test` cubrió los títulos de shell, agente, mod, nombre explícito y carpeta activa, además de comprobar que ambos mods producen el mismo resultado. `herdr-app check` pasó para `mate-tabbar` y `mate-inbox`. La primera prueba en vivo detectó que Herdr prohíbe importar fuera de la carpeta del mod; se corrigió esa frontera y la lista lateral volvió a renderizar.
- T3 Code (Beta) 0.1.18 mostró “Up to Date” en About. Se revisó una conversación de un proyecto de juguete: mensajes diferenciados, actividad plegable, compositor inferior y contexto del proyecto. Orca se actualizó automáticamente de 1.4.324 a 1.4.328 durante la revisión; su bienvenida mostró el nuevo compositor y una opción Threads de lista plana. No se envió ningún prompt a estos servicios.

## Revisión visual del comparador y del idioma — 30 de diciembre de 2026

- La vista anterior mostraba un diff Git sin estructura. En Herdr para Windows, la vista nueva permitió filtrar la rama `main` y mostró 60 archivos con totales `+1029 −137` en el proyecto Mate. Al seleccionar `README.md`, se vieron hunks, números de línea y fondos distintos para adiciones y eliminaciones. La lista de archivos se obtuvo completa y el detalle se cargó por archivo; las líneas largas requieren desplazamiento horizontal.
- **New session** mostró un compositor centrado con **No project**, proyecto `mate`, Codex/OpenCode/Copilot instalados y primer mensaje. Al seleccionar Codex se mostraron **Model ID · optional** y los niveles de esfuerzo. No se envió ningún prompt ni se inició inferencia.
- Mate Settings mostró English y Español. La selección de Español cambió las etiquetas de las vistas Mate inspeccionadas; se corrigió una colisión de controles en la fila de apariencia. Se restauró English después de la prueba. Files, Changes y la terminal son superficies nativas de Herdr y no se validaron como traducidas.
- `scripts/test-compare-parse.mjs` cubre el parseo de archivos, conteos, hunks y límites de argumentos para rama y ruta. `scripts/test-themes.mjs` revisa el contraste de los fondos de diff en las cuatro paletas. La revisión visual no cubre ventanas estrechas, teclado, lector de pantalla ni el flujo posterior a Send.

## Compositor inspirado en la referencia T3 Code — 30 de diciembre de 2026

- En Herdr para Windows, **New session** mostró `What should we build in mate?`, el vínculo para comenzar sin proyecto y una tarjeta de mensaje compacta. El pie reunió proyecto, Codex, modelo predeterminado, esfuerzo y envío inactivo con mensaje vacío.
- El selector expandido mostró Codex, OpenCode y Copilot instalados. Codex ofreció **Provider default**, GPT-6.3 Astra, GPT-6.2 Sol, GPT-6.1 Terra y GPT-6 Luna. Al seleccionar Sol, el pie cambió a `Codex · GPT-6.2 Sol · Default`; no hubo entrada manual de ID. La lista se basa en [modelos publicados](https://developers.openai.com/api/docs/models) y no verifica acceso de esta cuenta.
- Se reemplazaron checks y flechas de texto por SVG. Una captura posterior mostró las tres columnas alineadas y el check de selección. No se envió ningún mensaje ni se abrió inferencia.
- La prueba descubrió que cerrar Settings como diálogo o pestaña de Herdr descartaba el borrador vacío. Settings se movió al panel lateral: se alternó Español e English y se volvió a sesiones con la pestaña **New session** intacta. No se comprobó aún un borrador con texto, el teclado, ventanas estrechas ni un agente autenticado.
- `npm test`, `scripts/test-install-mate.ps1`, `node --check` y `git diff --check` pasaron. `herdr-app status` mostró `errors: []` después de instalar las copias locales.

## Permisos iniciales y revisión T3 Code/Orca — 30 de diciembre de 2026

- Se revisaron de nuevo la nueva conversación y una conversación existente de T3 Code (Beta) 0.1.18, y la bienvenida, el selector de modelo, un workspace con pestañas de agente/archivo/PDF/terminal y el menú `+` de Orca 1.4.328. No se escribieron prompts ni se accionó la terminal en estas aplicaciones. Los hallazgos y límites de Mate están en [la revisión de interfaces](SESSION_UI_REVIEW.md).
- Se escribieron primero pruebas para el mapeo de `--sandbox` y `--ask-for-approval`, rechazo de acceso completo y argumentos incompatibles, exigencia de proyecto para escritura y cancelación simulada. `node scripts/test-compose.mjs` pasó sin invocar Codex.
- En Herdr App 0.1.21 se vio el selector **CLI default / Read-only / Workspace write**. Elegir escritura actualizó el pie; pasar a **No project** la restableció a **CLI default**. Sin proyecto, la opción de escritura mostró **Choose a project first**. Se redujo la altura de la tarjeta de entrada tras comparar la captura con el compositor de T3 Code. No se probó el lanzamiento real de Codex ni se envió mensaje.
- En Settings se cambió a Español con el selector abierto: título, descripción de permisos, modo deshabilitado y pie cambiaron juntos. Se restauró English y volvió a la lista de sesiones sin perder la pestaña nueva.
- `npm test`, la prueba del instalador aislado, `herdr-app check mods/mate-compose` mediante la ruta instalada, `node --check` y `git diff --check` pasaron. La copia Mate del mod instalada para esta prueba dio `errors: []` en `herdr-app status`. El CLI no estaba en el `PATH` de esta terminal de prueba. Falta revisar este control con teclado, tema oscuro y ventana estrecha.

## Entrada de nueva sesión — 30 de diciembre de 2026

- La primera prueba desde cero espacios reveló que Herdr rechaza `tab.new` con mod cuando no existe un espacio. Se corrigió el flujo para crear un espacio local, esperar a que aparezca, abrir el borrador y cerrar la terminal inicial. La ventana mostró finalmente solo **New session** y ningún terminal activo; la shell fue visible de forma transitoria durante la creación.
- La flecha del lápiz abrió un menú **Chat / Terminal**. Terminal mostró **No project** y los agentes instalados detectados en ese momento, Codex y OpenCode. Se cerró el menú sin seleccionar agente. Desde cero espacios, elegir Chat en ese menú abrió el borrador y cerró la shell inicial y el menú tras la transición. La selección de proveedor y el lanzamiento real no se probaron para evitar inferencia.
- En Settings se probaron **Always ask** y **Terminal: choose agent**: el lápiz abrió respectivamente el menú de dos opciones y el selector de proveedor. Se restauró **Chat (default)**. El borrador de chat siguió abierto al cambiar la preferencia y cerrar los menús.
- `scripts/test-session-entry.mjs` cubre la preferencia, validación de agentes instalados, rechazo de flags de omisión, cancelación simulada y la secuencia de crear espacio/abrir borrador/cerrar shell. Falta comprobar la selección real de agente en terminal, el selector de carpeta y el menú en español, tema oscuro y ventana estrecha.

## Chat nativo Codex y apertura sin shell — 30 de diciembre de 2026

- Desde cero espacios, el lápiz mostró el compositor centrado y `herdr-app ls` devolvió `spaces: []`: abrir Chat ya no creó una shell. La vista usa un hijo del stack del layout. Enviar el primer mensaje creará el espacio detrás de esa vista, añadirá la pestaña de chat y cerrará la shell inicial antes de mostrar las pestañas; la secuencia se probó con comandos simulados, sin inferencia.
- Se abrió una pestaña descartable `mate-chat` sin mensaje. La ventana mostró el estado vacío **Talk with Codex**, el compositor inferior y una tarjeta **Codex** en la lista de sesiones. `herdr-app status` devolvió `errors: []`. Se cerró el espacio descartable y se restauró el compositor sin espacios. No se envió un turno real.
- `scripts/test-chat-bridge.mjs` cubre validación de permisos, eventos de mensaje, solicitud de aprobación, decisión con ID correcto, rechazo de ID ajeno y cancelación simulada mediante `turn/interrupt`. `scripts/test-compose.mjs` cubre el orden de crear espacio, pestaña y cerrar shell. `npm test`, la prueba del instalador aislado, `node --check` y `git diff --check` pasaron. El puente real de Codex requiere un primer turno autenticado y una solicitud de aprobación real para validar la integración completa.
