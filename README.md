# SAMAKOD

Minimal URL → QR PNG generator. Paste a link, get a scannable code. No backend, no build step.

**Live:** [sama-ndari.github.io/samakod](https://sama-ndari.github.io/samakod/)

## Features

- Paste any `http(s)` URL
- QR with error correction **M**, quiet zone **4**, crisp black/white modules
- Preview on canvas
- Download as `samakod-qrcode.png`
- Works offline (`file://` or GitHub Pages)
- Zero dependencies at runtime — vendored QR library included

## Quick start

Open `index.html` in a browser, or serve locally:

```bash
npx serve .
# → http://localhost:3000
```

Default URL is `https://www.samandari.dev`.

## GitHub Pages

1. Push this repo to `main`
2. **Settings → Pages → Build and deployment**
3. Source: **Deploy from branch** → `main` → `/ (root)`
4. Site URL: `https://<username>.github.io/samakod/`

## Project layout

```
├── index.html          # UI
├── style.css           # Styles
├── app.js              # QR logic + download
└── js/
    └── qrcode-generator.js   # Vendored QR encoder (MIT)
```

## Stack

HTML · CSS · vanilla JavaScript · Canvas API

## License

MIT
