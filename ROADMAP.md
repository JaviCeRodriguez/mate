# Roadmap

Reinicio: 29 de diciembre de 2026. Avanzamos de una base mínima a funciones concretas, una por vez. Las casillas registran evidencia local, no promesas de paridad con Herdr ni fechas de entrega.

## M0 — Base Herdr usable

- [x] Retirar el prototipo anterior de escritorio, sus pruebas, workflows y documentación específica.
- [x] Conservar una landing sencilla y documentación de arranque.
- [x] Registrar la decisión de usar la app y el core oficiales de Herdr en un ADR.
- [x] Añadir una comprobación pasiva de los binarios, sin instalar, autenticar ni lanzar agentes.
- [ ] Instalar Herdr por el canal oficial en una máquina de prueba y comprobar `herdr-app` y `hc`.
- [ ] Validar manualmente: abrir un espacio y una terminal local, cerrar la ventana, volver a abrirla y recuperar la terminal.
- [ ] Registrar versión, sistema operativo y resultado de esa prueba en `docs/VERIFICATION.md`.

M0 termina cuando esa prueba manual funciona. Hasta entonces, el repositorio está preparado para la base, pero no se declara una integración Mate validada.

## M1 — Primer aporte propio

- [ ] Elegir **una** necesidad real observada en el uso básico, junto con el usuario.
- [ ] Implementarla como layout o mod personal de Herdr, según la [guía versionada de la app](https://herdr.dev/guide/).
- [ ] Revisar sus límites de archivos y procesos. Si es un mod, pasar `herdr-app check` y probarlo en la ventana.
- [ ] Documentar instalación, reversión, accesibilidad y comportamiento en un ADR nuevo.

## M2 — Experiencia Mate

- [ ] Ajustar la landing para mostrar únicamente funciones verificadas de Mate.
- [ ] Evaluar personalización visual después de que la primera función propia sea estable.
- [ ] Incorporar mejoras pequeñas de navegación o presentación según tareas concretas del usuario.

## Más adelante — Integraciones

- [ ] Evaluar mods de la galería uno por uno antes de adoptarlos; leer sus archivos y permisos.
- [ ] Considerar agentes, revisiones, worktrees o máquinas remotas solo con un caso de uso y límites explícitos.
- [ ] Para cada proveedor nuevo: documentar autenticación y permisos oficiales, y probar cancelación con mocks antes de integrar.

No hay trabajos automáticos, inferencia paga iniciada por Mate, extracción de tokens ni permisos persistentes aprobados por este plan.
