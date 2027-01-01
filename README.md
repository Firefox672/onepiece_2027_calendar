# One Piece 2027 — Immersive Calendar (Modular Edition)

A mobile-first, iOS Liquid Glass-styled 2027 calendar with Andhra Pradesh holidays (`G.O.Rt.No. 2231`), 12 monthly One Piece posters, custom photo framing, job calendar/PDF import, and PWA install support.

## Folder Structure

```text
One_Piece_2027_Calendar/
├── .nojekyll
├── README.md
├── index.html          # Clean HTML structure linking external CSS & JS
├── manifest.json       # PWA manifest
├── sw.js               # Service worker caching all modular assets & images
├── css/
│   └── styles.css      # Theme, iOS Liquid Glass tiles, weekday glass bar, print styles
├── js/
│   ├── data.js         # MONTHS metadata (linked to images/*.webp), WEEKDAYS, BASE_EVENTS
│   └── app.js          # Calendar rendering, search, gallery, custom photos, import/export
├── images/
│   ├── 01_jan.webp ... 12_dec.webp   # 12 enhanced monthly artwork files
└── icons/
    ├── apple-touch-icon.png
    ├── icon-192.png
    └── icon-512.png
```

## Running Locally or Hosting

Because images, CSS, JS, and the service worker are separate files, open this folder via a local web server (for example **VS Code Live Server** or `python3 -m http.server`) or deploy directly to **GitHub Pages** / **Netlify** / **Vercel**.
