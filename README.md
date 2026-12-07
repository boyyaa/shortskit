# ShortsKit: free web tools for short-form creators (MVP v0.1)

A static web app that runs 100% in the browser (no backend, no upload, $0 server cost). It's built for deployment on Cloudflare Pages.

## Folder structure

```
shortskit/
├── index.html          # Single page: top tabs + 3 tool panels + ad/affiliate slots
├── css/
│   └── style.css       # Dark creator-tool UI, responsive (mobile & desktop)
├── js/
│   ├── i18n.js         # EN (default) / KO dictionary + language switch
│   ├── util.js         # Download, PNG, escaping helpers
│   ├── safezone.js     # 1. Safe Zone Checker (zone % values at the top of the file)
│   ├── extractor.js    # 2. Last Frame & Sheet Extractor (Canvas)
│   ├── motion.js       # 3. Motion Graphic Builder (self-contained HTML templates)
│   └── app.js          # Tabs, hash routing (#safezone / #extractor / #motion), boot
├── assets/             # Logo, OG image, favicon (to add)
├── _headers            # Cloudflare Pages security/cache headers
├── robots.txt
└── README.md
```

## Run locally

- Double-click `index.html`. It works as-is with no server.
- Or run `npx serve .` / `python3 -m http.server 8000` and open http://localhost:8000

## Deploy to Cloudflare Pages ($0)

1. Push this folder to a GitHub repo.
2. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git.
3. Build command: *(leave empty)*. Build output directory: `/`
4. Deploy. Add a custom domain later if you like.

Alternatively, use "Upload assets" and drag-and-drop the folder.

## Monetization hooks

- `.ad-slot`: one under each tool. After AdSense approval, replace the slot's content with your `<ins class="adsbygoogle">` unit. Put the AdSense loader script in `<head>` (there's a comment marking the spot).
- `.affiliate`: change `href="#"` to your affiliate links. Keep `rel="sponsored"`.
- Before applying to AdSense, add these pages: Privacy Policy, About, and Contact. Adding a short how-to text block under each tool also helps.

## Tuning safe zones

Edit `SAFE_ZONES` in `js/safezone.js`. The values are percentages of a 1080×1920 frame. Platform UIs change often, so treat them as approximate.

## Roadmap (next steps)

- Drag-and-drop files, and paste images from the clipboard
- Safe zone: custom text guide, export the overlay as a PNG
- Extractor: pick exact timestamps per cell, JPG/WebP output
- Motion: more templates (progress ring, quote card, ranking list), font picker, and direct WebM export via `MediaRecorder` + canvas
- SEO: a separate landing page per tool (`/safe-zone-checker`, …), OG images, and sitemap.xml
- Live: https://shortskit.woflrhkd.workers.dev
