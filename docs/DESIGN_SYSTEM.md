# Sistema de diseño de Mate

## Paletas

| Familia | Claro | Oscuro | Idea visual |
| --- | --- | --- | --- |
| Mate | `mate-claro` | `mate-oscuro` | Verde yerba, crema y tonos de hoja. |
| Albiceleste | `albiceleste-claro` | `albiceleste-oscuro` | Celeste, blanco, azul profundo y un acento dorado inspirado en camisetas argentinas. |

El layout usa Mate claro u oscuro según la apariencia del sistema. En **Settings → Look → Theme** se elige otra paleta. Los temas se aplican a terminales, paneles y mods que lean los colores semánticos de Herdr. Los archivos de `themes/` son los valores fuente; se pueden duplicar con otro nombre para una preferencia personal.

## Roles y componentes

- `background`: terminal; `canvas`: fondo entre paneles; `surface`: contenido; `chrome`: barra lateral y cabeceras.
- `foreground`: texto principal; `muted` y `dim`: texto secundario; `accent`: enlaces, acciones y foco; `accent_foreground`: texto sobre el acento.
- `selected` y `hover`: estados de filas; `border`: divisores; `working`, `blocked`, `done`, `idle`: estados de agentes. El color acompaña al texto de estado, no lo sustituye.
- La barra lateral muestra **Sesiones** con un bloque por estado. Cada fila lleva proyecto, título, estado en texto y rama; el punto de color ayuda a identificar el estado. **Archivar** y **Restaurar** son acciones explícitas. La navegación del panel usa etiquetas **Archivos**, **Cambios** e **Historial**. La acción de navegador tiene texto explícito. El historial muestra asunto en una línea, autor/fecha/hash en una segunda y detalles del commit al seleccionar.
- El compositor central usa selección explícita de proyecto, proveedor, modelo y esfuerzo antes del mensaje inicial. Los agentes instalados usan nombre e ícono de Herdr. La barra de pestañas conserva nombres e iconos de las vistas y ofrece un botón `+` con opciones de icono, título y descripción; Settings está fijo al pie de la barra lateral.

El panel lateral mide 264 px y el panel de archivos/historial 360 px por defecto; ambos permiten ajuste dentro de los límites del layout. El contenido usa la tipografía UI configurada por la persona. Para el grafo, los carriles tienen paso de 12 px y cada fila mide 44 px; esos valores conservan espacio para el asunto en el panel estrecho.

## Legibilidad

`scripts/test-themes.mjs` comprueba contraste mínimo de 4,5:1 en las cuatro paletas para texto sobre fondos principales, texto secundario, acentos y colores ANSI usados como contenido. La selección de filas también conserva ese contraste. El chequeo es estático: la revisión visual en Herdr se registró en [verificación](VERIFICATION.md). Antes de sumar nuevos colores, agregar el rol al tema claro y oscuro y volver a correr `npm test`.
