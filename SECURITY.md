# Seguridad de la nueva base

Mate aún no ejecuta procesos ni lee archivos del usuario. La landing y el script de comprobación son locales; el script solo busca los nombres `herdr-app` y `hc` en `PATH` y no los inicia.

Herdr es software externo con su propio modelo de procesos y archivos. Sus terminales pueden ejecutar programas elegidos por el usuario y sus mods pueden añadir capacidades. Antes de incorporar un mod, leer su código, revisar accesos a archivos, ejecución de procesos y red, y comprobarlo con la versión instalada. No copiar configuraciones privadas, sesiones, registros ni credenciales al repositorio.

Las herramientas de agentes se instalan y autentican por sus canales oficiales. Mate no pide tokens ni inicia inferencia. No se agregan permisos de aprobación automática.
