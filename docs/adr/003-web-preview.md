# ADR 003 — Vista previa HTML del proyecto

Estado: etapa externa implementada para Windows en M1; vista integrada pendiente, 29 de diciembre de 2026.

## Necesidad

Al probar el proyecto Tierra–Luna, Files permitió leer `index.html`, pero no ver su resultado interactivo dentro de Mate. El usuario quiere una vista de navegador junto a la sesión y los archivos.

## Límite actual

La guía instalada de Herdr App 0.1.21 dice que un mod no puede usar HTML, CSS ni WebView. Files ofrece vista previa de código. La comunidad exploró un navegador como proceso externo que envía cuadros a un panel; [Herdr Browser](https://github.com/ogulcancelik/herdr-browser) se declara discontinuado y remite a [Terminal Browser](https://github.com/zenbu-labs/terminal-browser), cuya guía Windows exige WSL. Eso no valida una experiencia Mate nativa de Windows.

## Camino propuesto

1. Acción explícita **Abrir index.html en navegador** en el panel de Mate. El mod toma la carpeta del espacio local activo y delega al script `open.ps1`, que exige ruta absoluta, carpeta y archivo normales y lanza el archivo con la asociación predeterminada de Windows. No inicia servidores ni abre URLs automáticamente. Se limita a `index.html` de la raíz por ahora; elegir cualquier HTML queda para otra iteración. Herdr conserva la terminal y el espacio.
2. Investigar una vista integrada real para Windows solo después de validar el flujo anterior. Las opciones son soporte nuevo en Herdr, un proceso de navegador con renderizado hacia el panel o un cliente Mate propio sobre `herdr-core`. No se elige una implementación en este ADR.

## Límites de archivos y procesos

Un HTML del proyecto es contenido no confiable: scripts pueden ejecutar y solicitar red cuando se renderiza. La primera etapa debe exigir una apertura explícita del usuario y usar la seguridad normal del navegador. Una etapa integrada necesitaría política de origen/red, control de navegación, aislamiento del perfil, ciclo de vida del proceso, cierre/cancelación, permisos de archivos y pruebas en Windows. No debe leer credenciales de navegadores ni exponer directorios fuera del proyecto por defecto.

La acción no se ofrece para espacios remotos. El proceso recibe el script y la carpeta como argumentos separados, sin interpolación de shell. El script rechaza `index.html` si es directorio o punto de análisis; la prueba local cubre ausencia, archivo normal y directorio. Esta cuenta no permite crear un enlace simbólico para probar ese rechazo. `herdr-app check` validó la carga del mod; queda pendiente el clic manual y la confirmación visual del navegador.
