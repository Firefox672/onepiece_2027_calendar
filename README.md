# One Piece 2027 Immersive Calendar (GitHub Pages + Installable PWA)

This folder is ready to deploy straight to **GitHub Pages**. Once deployed over HTTPS, users on Android (Chrome, Samsung Internet, Edge) and iPhone (Safari) can install it directly as a full-screen mobile app from the **Install App** button inside the menu bar — no Play Store or native app build required.

## Contents
- `index.html` — Full interactive calendar with all 12 enhanced posters embedded
- `manifest.json` — Web App Manifest (standalone mobile app config)
- `sw.js` — Service Worker for offline caching and install prompt support
- `icons/` — App icons (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png`)
- `.nojekyll` — Ensures GitHub Pages serves all files as-is

## Deploy to GitHub Pages (No coding required)
1. Sign in to GitHub and click **New repository** (name it e.g. `one-piece-2027-calendar`, set to **Public**).
2. Click **uploading an existing file** and drag all files **inside** this folder (`index.html`, `manifest.json`, `sw.js`, `.nojekyll`, `icons/`, and `README.md`) into the repository.
3. Click **Commit changes**.
4. Go to **Settings → Pages**.
5. Under **Build and deployment → Source**, choose **Deploy from a branch**, pick **`main`** and **`/ (root)`**, then click **Save**.
6. Wait ~1–2 minutes. Your live link will be `https://<your-username>.github.io/one-piece-2027-calendar/`.

## Installing as an App on Phone
- **Android (Chrome / Samsung Internet / Edge):** Open your live link, tap the **menu button (☰)** → **Install App** (or the download icon in the top header) to trigger the native install prompt.
- **iPhone / iPad (Safari):** Open your live link, tap **Share** → **Add to Home Screen** (also accessible from **☰ → Add to Home Screen**).
