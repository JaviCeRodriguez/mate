# Seguridad de la nueva base

El layout Mate no ejecuta procesos por sí mismo: usa los bloques que entrega Herdr. El script de comprobación busca `herdr-app` y `hc` en `PATH` o en los directorios oficiales de instalación Windows y no los inicia. El instalador Mate lee el layout, ocho mods y cuatro temas del repo y los crea únicamente bajo `~/.config/herdr-app/`; rechaza destinos existentes y directorios enlazados. Su prueba usa una carpeta aislada dentro de la salida ignorada de la landing.

Herdr es software externo con su propio modelo de procesos y archivos. Sus terminales pueden ejecutar programas elegidos por el usuario y sus mods pueden añadir capacidades. Antes de incorporar un mod, leer su código, revisar accesos a archivos, ejecución de procesos y red, y comprobarlo con la versión instalada. No copiar configuraciones privadas, sesiones, registros ni credenciales al repositorio. Las capturas de M0 y Tierra–Luna se revisaron antes de incluirlas.

El mod de sesiones lee el estado que Herdr expone y usa sus comandos `space.select`, `tab.select`, `tab.settle` y `tab.unsettle`. No recorre archivos, no lee procesos ni llama a la red. La marca local de sesión finalizada solo contiene identificadores de pestaña y fecha; no guarda contenido de conversaciones. Las capturas nuevas se revisaron antes de incluirlas.

El compositor pregunta a Herdr qué agentes están instalados, sin leer credenciales. El lanzamiento ocurre solo tras pulsar **Iniciar sesión** con un mensaje no vacío. Herdr abre el CLI en una terminal y el proveedor aplica su autenticación y permisos; Mate no concede permisos. La comparación ejecuta `git branch` y `git diff` con argumentos separados y solo en carpetas locales. El documento usa una escritura atómica con contenido esperado, limita el nombre a un archivo de la raíz del proyecto y rechaza destinos existentes. Un borrador de chat o documento pide confirmación antes de cerrarse desde la barra de pestañas. La edición no guarda automáticamente.

Las herramientas de agentes se instalan y autentican por sus canales oficiales. Mate no pide tokens ni inicia inferencia. No se agregan permisos de aprobación automática.
