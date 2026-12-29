# ADR 005 — Temas Mate y Albiceleste

Estado: implementado para M1 en Windows, 29 de diciembre de 2026.

Mate distribuye cuatro temas nativos de Herdr: Mate claro/oscuro y Albiceleste claro/oscuro. La pareja Mate es la predeterminada del layout y sigue la apariencia del sistema. Settings → Look permite elegir cualquiera de las cuatro paletas. No se agrega un editor propio de colores: Herdr ya permite elegir temas y ajustar sus colores en la configuración.

Las paletas Albiceleste toman como referencia visual celeste, blanco, azul oscuro y dorado de camisetas de la selección argentina; los tonos se ajustaron para texto de terminal, paneles y estados. El [sistema de diseño](../DESIGN_SYSTEM.md) define sus roles. La prueba automatizada exige al menos 4,5:1 para texto principal, secundario, acento y colores ANSI de contenido sobre los fondos previstos.

El instalador copia archivos JSON con creación exclusiva en `themes/`; no modifica `settings.json` ni reemplaza temas personales. Los mods usan `theme()` y responden al cambio de paleta. Se observaron las cuatro variantes en Herdr para Windows. Falta comprobar la experiencia en macOS/Linux.
