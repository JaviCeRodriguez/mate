# Seguridad de la nueva base

El layout Mate no ejecuta procesos por sí mismo: usa los bloques que entrega Herdr. El script de comprobación busca `herdr-app` y `hc` en `PATH` o en los directorios oficiales de instalación Windows y no los inicia. El instalador Mate lee `layouts/mate.json` del repo y crea únicamente `~/.config/herdr-app/layouts/mate.json`; rechaza un destino existente y directorios enlazados. Su prueba usa una carpeta aislada dentro de la salida ignorada de la landing.

Herdr es software externo con su propio modelo de procesos y archivos. Sus terminales pueden ejecutar programas elegidos por el usuario y sus mods pueden añadir capacidades. Antes de incorporar un mod, leer su código, revisar accesos a archivos, ejecución de procesos y red, y comprobarlo con la versión instalada. No copiar configuraciones privadas, sesiones, registros ni credenciales al repositorio. Las capturas de M0 y Tierra–Luna se revisaron antes de incluirlas.

Las herramientas de agentes se instalan y autentican por sus canales oficiales. Mate no pide tokens ni inicia inferencia. No se agregan permisos de aprobación automática.
