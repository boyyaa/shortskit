# ShortsKit: free web tools for short-form creators (MVP v0.1)

A static web app that runs 100% in the browser (no backend, no upload, $0 server cost). It's built for deployment on Cloudflare Pages.

## Folder structure

```
shortskit/
├── index.html          # Single page: 2 tool panels (#safezone, #extractor) + ad/affiliate slots + guides
├── about.html          # About (EN + KO)
├── privacy.html        # Privacy Policy (EN + KO)
├── contact.html        # Contact (EN + KO)
├── css/
│   └── style.css       # Dark creator-tool UI, responsive (mobile & desktop)
├── js/
│   ├── i18n.js         # EN (default) / KO dictionary + language switch
│   ├── util.js         # Download, PNG, escaping helpers
│   ├── safezone.js     # Safe-zone percentages (zone % values at the top of the file)
│   ├── overlay.js      # Draws the app-button overlay on the preview
│   ├── encoder.js      # MP4/WebM export (WebCodecs + own MP4 writer)
│   ├── vertical.js     # 1. Check & make vertical: text, clips, TOP N ranking, export
│   ├── extractor.js    # 2. Scene gallery, thumbnail picks, frame saving
│   ├── affiliate.js    # Recommended-tool links — edit referral URLs here only
│   ├── app.js          # Tabs, hash routing (#safezone / #extractor), boot
│   ├── presets.js      # "?tool=…" link presets for AI assistants
│   └── aihelp.js       # "Use with AI" modal
├── assets/             # Logo, OG image, favicon
├── _headers            # Cloudflare Pages security/cache headers
├── robots.txt · sitemap.xml · llms.txt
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

- `.ad-slot`: ad slot exists but stays `hidden`. After AdSense approval, replace the slot's content with your `<ins class="adsbygoogle">` unit and remove `hidden`. Put the AdSense loader script in `<head>` (there's a comment marking the spot), and add the `google-adsense-account` meta tag or script with your `ca-pub-…` ID.
- `.affiliate` cards: the address each card opens lives in **`js/affiliate.js`** (`AFFILIATE_LINKS`). Paste your referral URL there; the card `href` in `index.html` is only the no-JS fallback. Keep `rel="noopener noreferrer sponsored"` and `target="_blank"`.
- Disclosure: an affiliate note sits next to the recommended-tools heading, in the footer, and in the About and Privacy pages. Keep it in all four places.
- AdSense review: Privacy, About and Contact are complete and linked from every page; each tool has how-to, spec and FAQ text in `index.html` and both languages.

## Tuning safe zones

Edit `SAFE_ZONES` in `js/safezone.js`. The values are percentages of a 1080×1920 frame. Platform UIs change often, so treat them as approximate.

## Roadmap (next steps)

- Drag-and-drop files, and paste images from the clipboard
- Safe zone: custom text guide, export the overlay as a PNG
- Extractor: pick exact timestamps per cell, JPG/WebP output
- Motion: more templates (progress ring, quote card, ranking list), font picker, and direct WebM export via `MediaRecorder` + canvas
- SEO: a separate landing page per tool (`/safe-zone-checker`, …), OG images, and sitemap.xml
- Live: https://shortskit.woflrhkd.workers.dev
