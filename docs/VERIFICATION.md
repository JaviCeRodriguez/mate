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
