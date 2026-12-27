# Mate landing and docs

Dependency-free static website. The build imports the repository's public architecture, provider, performance, verification, roadmap and security documents directly, so the website reflects committed evidence. The screenshot is the checked-in browser fixture, not an authenticated provider turn.

```sh
cd web
npm run build
npm test
npm run preview
```

Open http://127.0.0.1:4180/mate/. The GitHub Pages project base defaults to `/mate/`. To preview root hosting, use `SITE_BASE=/` and rebuild. Set `SITE_BASE` to the correct URL path when hosting somewhere else (absolute path beginning and ending in /).

The CI workflow builds the site, checks all internal links, and uploads the Pages artifact. Repository settings must select **GitHub Actions** as the Pages source before manual dispatch. No provider credentials or server tokens needed.

The app remains a native alpha; the website does not distribute unsigned binaries or run an AI agent. Planned items (including proactive bots) are distinguished from implemented features.
