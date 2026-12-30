# ADR 009 — Títulos contextuales y cierre de pestañas

Estado: implementado y probado en Windows, 30 de diciembre de 2026.

## Decisión

Las pestañas sin nombre elegido muestran el agente identificado por Herdr o un número legible de terminal, seguido de la carpeta activa. El nombre explícito de la pestaña tiene prioridad. El formato se aplica también a la lista de sesiones. Solo se muestra el último componente de `pane.cwd`; Mate no lee el proceso, el disco ni el contenido de la terminal para inferir títulos. Si no hay carpeta activa, se usa la carpeta del espacio.

La × de la barra detiene la propagación mediante el contexto de clic de gpui-kit antes de invocar `tab.close`. La lista lateral ofrece la misma acción; los borradores de chat pasan por el diálogo existente de descarte. Archivar sigue siendo una acción separada que conserva la terminal. Cerrar una terminal delega en Herdr el fin de su proceso y su confirmación para el último tab del espacio.

Herdr aísla los módulos de cada mod a su propia carpeta. Los dos pequeños formateadores de título se mantienen locales a `mate-tabbar` y `mate-inbox`; una prueba comprueba que producen el mismo resultado. No se guardan títulos automáticos en el estado: reflejan cambios de directorio y programa en vivo.

## Alcance del chat

T3 Code 0.1.18 mostró un hilo con mensajes separados, actividad plegable, compositor inferior y contexto del proyecto a la derecha. Orca 1.4.328 mostró pestañas cerrables, título editable de panel, elección de agente y proyecto en el compositor y una nueva vista Threads. Mate adopta aquí la claridad de nombres y cierre. La conversación de agente sigue en la terminal administrada por Herdr; una vista nativa de mensajes requiere integración con protocolos oficiales de proveedor y otra decisión.
