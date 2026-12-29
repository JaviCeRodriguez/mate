# Herdr: observaciones para el reinicio

Revisado el 29 de diciembre de 2026 en fuentes oficiales:

- La [guía](https://herdr.dev/guide/) propone instalar la app, iniciar un programa desde una pestaña y consultar el `AGENTS.md` que trae la versión instalada. Sus ejemplos cubren tableros de agentes, temporizadores, trabajo remoto, revisores, worktrees, apariencia y mods.
- La [página de herdr-core](https://herdr.dev/core/) documenta `hc run`, `hc ls` y `hc attach`, terminales persistentes, la API para otros clientes y estados reportados mediante OSC 7501. Son funciones del proyecto upstream; Mate no las implementa.
- La [galería](https://herdr.dev/gallery/) muestra layouts y mods de la comunidad. Sirve para detectar necesidades frecuentes: organización de agentes, paneles de estado, navegación de espacios y estilos. La presencia o popularidad de un ejemplo no valida su seguridad ni su compatibilidad con nuestra versión.
- La [guía de archivos de la app](https://github.com/herdrdev/herdr-app/blob/master/defaults/AGENTS.md) indica que los layouts viven en JSON y los mods en JavaScript con gpui-kit, que las personalizaciones propias se hacen en copias, y que `herdr-app check` verifica mods. También explica qué archivos son estado local. Antes de crear un mod usaremos la guía instalada, que corresponde a la versión real.

Decisión de alcance: empezar con el flujo sin mods. Elegir una mejora propia después de probarlo evita diseñar una interfaz sin experiencia de uso.
