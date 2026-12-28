# Mate landing and docs

Dependency-free static website. The build imports the repository's public architecture, provider, performance, verification, roadmap and security documents directly, so the website reflects committed evidence. Light and dark screenshots come from the checked-in browser fixture, not an authenticated provider turn. The landing switches screenshots with its theme and gives the image a small pointer highlight on motion-capable devices.

```sh
cd web
npm run build
npm test
npm run preview
```

Open http://127.0.0.1:4180/mate/. The GitHub Pages project base defaults to `/mate/`. To preview root hosting, use `SITE_BASE=/` and rebuild. Set `SITE_BASE` to the correct URL path when hosting somewhere else (absolute path beginning and ending in /).

Vercel is the automatic deployment and build/test check for this website. The optional GitHub Pages mirror builds and publishes only when its workflow is manually dispatched, avoiding duplicate CI on normal pushes. Repository settings must select **GitHub Actions** as the Pages source before manual dispatch. No provider credentials or server tokens needed.

The app remains a native alpha; the website does not distribute unsigned binaries or run an AI agent. Planned items (including proactive bots) are distinguished from implemented features.

## Optional browser QA

With Playwright installed in the parent repository (`npm ci` at root), run the local preview then execute `node web/tests/browser-review.mjs` from the repository root. Set `PLAYWRIGHT_MODULE` to an existing Playwright module path and `CHROME_EXECUTABLE` to an installed Chromium-compatible browser if needed. It captures desktop/mobile previews in the ignored `web/dist/review` directory, checks navigation, keyboard, responsive layout, reduced motion and copy controls (stubbed clipboard).

## Vercel deployment

Connect the existing GitHub repository and choose the web/ directory as the project root. Include source files outside that directory because the generator reads public documentation and screenshots from the repository root. The checked-in vercel.json supplies the static build and output configuration. Vercel builds at / and uses VERCEL_PROJECT_PRODUCTION_URL for canonical metadata; GitHub Pages continues building at /mate/. No environment credentials or paid services are required.

## Mermaid diagrams

Markdown ```mermaid fences are rendered as accessible static SVG images with an optional collapsed source disclosure. The site stays dependency-free at runtime and during production builds. After editing a Mermaid fence, run `npm --prefix web run diagrams` from the repository root (Node.js 22+, npm and internet access for the pinned Mermaid CLI 11.12.0; the renderer normally installs Chromium). To reuse local Chrome instead, set `PUPPETEER_SKIP_DOWNLOAD=true` and `PUPPETEER_EXECUTABLE_PATH` to its executable before running. Commit the generated `web/public/diagrams/<sha256>.svg`, and remove obsolete SVGs if a diagram was replaced. The build fails if the exact normalized source hash has no rendered asset, so stale Mermaid images cannot silently ship. Add Mermaid `accTitle:` and `accDescr:` entries to new diagrams for meaningful screen-reader descriptions.

## Design system

The build copies the canonical icon and CSS tokens from ../design-system/. The site and native workspace expose a local system/light/dark preference; no external fonts or tracking. See [design system](../design-system/README.md) and [Mate's future proactive bots plan](../docs/PROACTIVE-BOTS-RESEARCH.md), both readable in the generated docs.
