# History Walk — GitHub Pages edition

This is a **separate static deployment**, not a replacement for the VM/Docker release.

## Publish on GitHub

1. Confirm repository `oxfoxlion/History-Walk` is public.
2. Open the repository's **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. Open **Actions → Deploy GitHub Pages (manual) → Run workflow**. Select the **main** branch and run it.
4. After both build and deploy jobs finish successfully, open **https://oxfoxlion.github.io/History-Walk/**.

Only an explicit workflow dispatch publishes or updates Pages. The workflow does not enable Pages itself, change repository visibility, push to the deploy branch, or access the VM. The existing root-path build and deploy workflow remain unchanged.

## Build locally

From the repository root with Node.js 22 and locked dependencies:

```bash
npm ci --no-audit --no-fund
node tools/build-pages.mjs
node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4175 --base /History-Walk/ --outDir dist-pages
```

Open `http://127.0.0.1:4175/History-Walk/`. The script refreshes the overview geometry if needed, runs TypeScript checks, then builds Vite with the exact repository base `/History-Walk/`. Output remains in ignored `dist-pages/`; `npm run build` produces the established root-path `dist/` used for the VM instead.

All public URLs used by the game (overview geometry, GLBs, textures, music and credits) use Vite's base URL. Vite rewrites the index's script, stylesheet and favicon URLs. GLB textures/buffers are embedded. The independent lightweight overview is loaded first (3D on desktop, a lower-memory GIS-based Canvas2D overview on handheld phones); the detailed interactive 3D world loads when a visitor chooses a play mode. GitHub Pages serves these as downloadable static assets; the client runs Three.js/Rapier entirely in the browser. There is no backend, no multiplayer server and no authentication in this edition.

The entire published artifact is checked below GitHub Pages' 1 GB published-site limit. As GitHub Pages is a public static hosting service, users receive the project assets and browser code; do not place secrets or unauthorized assets in the repository or `public/`. Existing source, music and model attribution is available at **[資料與素材來源](https://oxfoxlion.github.io/History-Walk/credits.html)**. Third-party rights remain as documented there.

## Existing VM deployment

The normal root-path `npm run build`, Dockerfile, nginx configuration, Compose project, and `Build and publish deploy branch` workflow are unchanged. The VM can continue using the existing `deploy` branch and its current root URL. Pages does not update or replace that branch.


## Verification

- Official references: [custom Pages workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages), [publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), [site limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). GitHub Pages also has a soft 100 GB monthly bandwidth quota; the large 3D assets can consume that faster than ordinary pages.
- The Actions workflow runs `node tools/verify-pages-http.mjs`, which serves the artifact at the exact subpath, rejects incorrect root requests, and checks the entry/icon/bundles, gzip model signature, exterior and interior GLB signatures, ranged audio, texture, and attribution files.
- To reproduce the native Chrome test in two local terminals: run `PAGES_TEST_PORT=4175 node tools/verify-pages-http.mjs --serve` (PowerShell: `$env:PAGES_TEST_PORT=4175; node tools/verify-pages-http.mjs --serve`) and then `node tools/qa-pages-browser.mjs`. Set `CHROME_PATH` if Chrome is not installed at the Windows default path. Results/screenshots are local ignored files under assets/.
- Verified 204,924,836-byte production Pages output; same source builds successfully at the root path with `npm run build`. Actual local strict-subpath Chrome: 20 landmarks, initial map ready 1.925 s with zero GLB requests; Duomo marker loaded 25 correctly prefixed GLBs and entered walking mode at (15, -342.5), then returned to the overview. No HTTP errors, runtime exceptions or accidental root requests. These are local development-computer timings, not promised Internet loading speeds.
