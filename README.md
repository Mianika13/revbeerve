# RévbeÉrve – weboldal

React + Vite + framer-motion. Élő oldal: https://mianika13.github.io/revbeerve/

- Fejlesztés: `npm install && npm run dev`
- Build: `npm run build` (egyetlen `dist/index.html`)

## Publikálás

A `main` ágra küldött minden push után a GitHub Action (`.github/workflows/deploy.yml`) lebuildeli az oldalt, és kiteszi a GitHub Pages-re.
