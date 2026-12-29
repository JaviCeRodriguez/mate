# ADR 002 — Mate como layout instalable

Estado: aceptado para M0, 29 de diciembre de 2026.

## Contexto

El reinicio dejó a Mate sin paquete propio: instalar Herdr por sí solo probaba Herdr, no Mate. La [galería](https://herdr.dev/layouts/JinJieBeWater/herdr-t3/) muestra el patrón de distribuir layouts y mods separados de la app. La [guía de Herdr](https://github.com/herdrdev/herdr-app/blob/master/defaults/AGENTS.md) permite layouts personales en `~/.config/herdr-app/layouts/` y explica que usan los mods de la app.

## Decisión

El primer paquete Mate contiene `layouts/mate.json`, que usa solo los bloques `spaces`, `agents`, `tabs` y la pestaña activa que entrega Herdr. El instalador Windows copia ese archivo a la configuración del usuario mediante creación exclusiva, sin sobrescritura. No hay mod, ejecutable propio, clave ni configuración de proveedor. La prueba puede usar una shell local sin inferencia.

La prueba con un proyecto real reveló que el bloque `tabs` de Herdr 0.1.21 espera también `panel` y `panel-body` para mostrar Files y Changes. El layout Mate ahora incluye esos nodos y los mods oficiales `files` y `changes`; `scripts/verify-layout.mjs` protege ese contrato estructural. El hallazgo y la nueva prueba están en [Verificación](../VERIFICATION.md).

## Límites de archivos y procesos

La fuente leída es un JSON versionado dentro del repositorio. El único destino escrito por el instalador es `~/.config/herdr-app/layouts/mate.json`, o un `ConfigRoot` explícito para pruebas. Se rechazan destinos existentes y directorios de configuración enlazados. El instalador no inicia Herdr, `hc` ni agentes. Al usar el layout, Herdr y `hc` administran terminales y su estado fuera de este repositorio. La instalación oficial de Herdr es una acción separada del usuario.

## Consecuencias

Una persona necesita Herdr App y el archivo Mate. M0 verifica el flujo en Windows x64; no afirma compatibilidad probada en macOS/Linux ni con agentes autenticados. Los cambios de Herdr pueden exigir actualizar el layout. Los mods futuros requerirán revisión propia de archivos, procesos, red y cancelación.
