# ADR 004 — Historial Git de solo lectura

Estado: implementado para M1 en Windows, 29 de diciembre de 2026.

## Decisión

Mate agrega `mate-history` al panel del proyecto. Muestra hasta 100 commits alcanzables desde ramas locales, remotas, etiquetas y HEAD; autor, fecha, asunto, referencias, padres y descripción completa al seleccionar uno. El grafo usa los padres reales de Git y el cálculo de carriles adaptado de [Git Graph para Herdr](https://github.com/rabeeh-ta/herdr-git-graph), bajo su licencia MIT incluida en `mods/mate-history/LICENSE.upstream`.

La [galería de Herdr](https://herdr.dev/gallery/) ofrece varios mods de Git Graph. El elegido como referencia incluye checkout, reset, merge, push y borrado de ramas. Mate incorpora únicamente su cálculo de carriles y una lectura de historial simplificada; no instala ese mod ni sus acciones de escritura.

## Límites de archivos, procesos y red

El mod ejecuta `git` con argumentos separados, carpeta del espacio activo y máquina de ese espacio. Solo llama a `rev-parse`, `log`, `config --get`, `show -s` y `for-each-ref`. No llama a fetch, push, agentes ni proveedores de IA; no escribe bajo `.git` por iniciativa de Mate. El resultado de Git queda limitado por Herdr a 8 MiB y cada comando tiene tiempo límite. La descripción visible se limita a 12.000 caracteres.

El enlace a un commit se construye solo para URL de origen sin credenciales en GitHub, GitLab o Bitbucket. Aparece cuando una referencia local de `origin` contiene el commit; no consulta la red ni garantiza que la referencia siga publicada. El navegador se abre únicamente al pulsar el enlace.

## Verificación y próximos pasos

Una prueba crea un repositorio descartable con rama y merge, compara padres y carriles, y valida metadatos y URL. Se probó la vista en Herdr con el repositorio de Mate. Falta agregar paginación y diffs de archivos por commit; el límite de 100 se mantiene explícito.
