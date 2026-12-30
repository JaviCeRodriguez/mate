# ADR 008 — Compositor de sesiones y pestañas de trabajo

Estado: implementado en Windows; el lanzamiento de agentes queda sin prueba de ejecución, 29 de diciembre de 2026.

## Decisión

**Nueva sesión** abre un borrador central en el proyecto local activo, que normalmente es el último visitado. Desde allí se puede cambiar a otro proyecto abierto o agregar una carpeta local. La barra lateral ofrece búsqueda, filtro de proyecto y Settings explícito. Las tarjetas muestran el nombre y el ícono que Herdr reporta para cada agente; sin agente se indica en texto.

El compositor usa `knownAgents()` para ofrecer agentes instalados, con sus `run` oficiales. El usuario elige proveedor, modelo (predeterminado o ID escrito), esfuerzo y primer mensaje. Solo **Iniciar sesión** llama `tab.new` con `argv` y `task`; cancelar o dejar el mensaje vacío no lanza nada. Para Codex se pasa `--model` y `--config model_reasoning_effort=…`; para Claude Code, `--model` y `--effort`. Los demás agentes usan sus argumentos predeterminados. Los valores son argumentos separados, nunca una línea de shell. No se agregan flags de aprobación automática, eliminación de sandbox ni login.

Herdr mantiene el proceso y el flujo interactivo posterior en su terminal. El panel central es un compositor visual para el primer mensaje; todavía no hay una vista nativa de transcripción continua. Esa integración requerirá el protocolo oficial de cada proveedor y otra decisión.

El botón `+` de la barra de pestañas abre opciones para chat, terminal, Files, Changes, comparación de ramas y documento de texto. La comparación ejecuta `git branch` y `git diff` de solo lectura en proyectos locales, con límite de salida y selección de una rama local enumerada. El documento empieza vacío y usa `writeTextFile` con comparación del contenido esperado: crea solo un nombre simple en la raíz del proyecto y rechaza sobrescrituras o cambios externos. Antes de cerrar un borrador de chat o documento, Mate pide confirmar que se descarte el contenido no enviado o no guardado.

## Autenticación y permisos

- **Codex CLI:** la persona instala y autentica Codex por su flujo oficial (`codex login`). Mate no lee el token, la configuración ni el estado de login. Codex conserva sus propias reglas de sandbox y aprobación; Mate no las cambia. El `codex --help` de la instalación local confirmó `--model` y `--config`.
- **Claude Code:** la persona instala Claude Code y sigue el [login oficial](https://code.claude.com/docs/en/setup). Sus [permisos y sandbox](https://code.claude.com/docs/en/sandboxing) siguen a cargo de Claude Code. La [referencia de CLI](https://code.claude.com/docs/en/cli-reference) documenta `--model` y `--effort`.
- **Otros agentes de Herdr:** solo se usa la plantilla `run` que ofrece `knownAgents()`; Mate no ofrece modelos o esfuerzos propios para ellos. Cada uno conserva su autenticación y permisos.

Iniciar un agente puede consumir el plan o generar cargos, según la cuenta de la persona. Ninguno se inicia automáticamente al abrir el borrador ni en las pruebas. No se probaron proveedores remotos; compositor, comparación y guardado se limitan a espacios locales.

## Límites

El ID de modelo se escribe a mano porque Herdr no expone un catálogo común de modelos por proveedor. Mate no valida que ese ID o esfuerzo sea compatible con la versión del agente; el CLI muestra el error si no lo es. El diff incluye archivos rastreados y puede omitir archivos nuevos sin seguimiento. El editor de texto no tiene formato ni vista previa; el borrador sin guardar se pierde si se cierra tras confirmar.
