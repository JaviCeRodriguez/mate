# ADR 006 — Entrada visible para nueva sesión

Estado: reemplazado por [ADR 008](008-session-composer-and-tabs.md), 29 de diciembre de 2026. Este documento conserva la decisión inicial del diálogo de dos opciones.

## Decisión

Mate coloca **Nueva sesión** al principio de la barra lateral. El diálogo ofrece **Elegir proyecto…**, que usa el selector de carpetas de Herdr, y **Sin proyecto**, que abre un espacio en la carpeta personal. Ambos caminos llaman al comando nativo `space.new` para crear un espacio local con terminal. No arrancan un agente ni piden credenciales.

Usar espacios y terminales de Herdr mantiene su persistencia y evita crear un segundo sistema de sesiones. La vista deja un lugar claro para incorporar proyectos recientes o elección de agente en una iteración posterior.

## Límites

El selector devuelve una carpeta elegida por la persona; Mate no recorre archivos ni ejecuta comandos de shell para descubrir proyectos. `space.new` crea el espacio y la terminal mediante Herdr. Se fuerza la máquina local porque el selector elige una ruta de esta computadora. Al cancelar el selector no se crea ningún espacio. La ejecución y el aspecto de esta función quedan sin verificar por pedido expreso del usuario.
