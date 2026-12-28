# Mate design system

One system for the native workspace, web landing and documentation. **Quiet warmth, deliberate function.** Mate is an Argentine open-source local-first Agent IDE, not a provider or hosted service. The original gourd/bombilla mark is a compact SVG, readable at 24px; wordmark is lowercase “mate.” with bold tracking. No font downloads, third-party marks or tracking.

- Sources: tokens.css defines semantic color, typography, spacing, radius and motion; mate.svg is the canonical icon. Consumer styles alias semantics rather than copy palettes.
- Light: warm paper, ink and yerba green. Dark: warm charcoal, soft paper text and spring green. Sky signals links/info, amber signals caution, red signals dangerous actions. Never rely on color alone.
- System font for product text; system monospace for code; generous leading for docs, denser 13px controls in IDE. Clear focus outlines, labeled controls, contrast for body text.
- Use the primary accent for a single primary action, soft accent for selected states, surface/line for structure. Motion is short and purposeful; decorative entrances honor reduced motion.
- Theme contract: localStorage `mate-theme` accepts only system/light/dark; absent or invalid means system, CSS follows prefers-color-scheme. Explicit choices set root data-theme. Native editor/terminal consume the same resolved semantic colors. Themes are local to each application/origin, not synchronized remotely.
- Future configurable themes: allowlist semantic color/token names, require safe CSS value parsing and WCAG text/background contrast validation, no arbitrary CSS/JS/network URLs, preview then confirm; preserve built-in defaults and reset. No custom theme editor yet.
- Design inspiration (not copied assets): Focus warm paper, expressive typography and restrained entrances; T3 Code direct developer voice; Orca product-first workspace and clear project boundaries.

Example: `color: var(--mate-text); background: var(--mate-surface); border: 1px solid var(--mate-line)`. Accent button uses accent and accent-ink together; keyboard focus uses link.
