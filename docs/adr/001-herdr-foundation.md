# ADR 001 — Base oficial de Herdr

Estado: aceptado para el reinicio local, 29 de diciembre de 2026.

Evolución: [ADR 002](002-mate-layout-package.md) agregó después un layout mínimo instalable y verificó M0 en Windows.

## Contexto

El prototipo propio de Mate creció en editor, proveedores, sesiones y UI antes de validar un flujo mínimo. El usuario pidió descartar ese progreso y avanzar por funciones pequeñas. La [guía de Herdr](https://herdr.dev/guide/) describe una app personalizable sobre [`herdr-core`](https://herdr.dev/core/): espacios, pestañas, terminales persistentes, layouts y mods.

## Decisión

Usar la app y el core oficiales de Herdr como base operativa. Mate empieza sin fork, cliente propio, proveedor propio, layout propio ni mod. El primer valor verificable será abrir una terminal local en un espacio, cerrar y volver a abrir la app, y encontrar la terminal aún disponible. El primer desarrollo Mate se decidirá tras esa prueba.

La landing queda reducida a un sitio estático que describe el estado real. El código del antiguo escritorio y sus pipelines se eliminan de la rama local. La historia Git anterior permanece recuperable; esta rama no se publica sin instrucción del usuario.

## Límites

La app y `hc` ejecutan procesos fuera de Mate. El usuario elige los programas y autoriza sus autenticaciones por canales oficiales. Mate no inspecciona archivos de credenciales ni ejecuta agentes durante el arranque o las pruebas. Cualquier mod futuro requiere revisión de lecturas/escrituras, subprocesos, red, cancelación y permisos antes de integrarse. No se asume que la persistencia o el estado de agentes funcionen igual en todas las plataformas sin prueba.

## Consecuencias

La base usable depende de instalar Herdr. Aquí solo se prepara el repo y un chequeo pasivo; todavía falta la validación manual en una máquina con Herdr. La personalización visual y las funciones de la galería pasan a hitos posteriores. La guía instalada de Herdr debe prevalecer sobre ejemplos de la web si difiere de la versión local.
