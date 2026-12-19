# SecurePixel Frontend (`CV-P03-021`)

Modular, accessible, frontend-only interface for **SecurePixel — Secure Image Steganography**, built with semantic HTML5, modular CSS, and vanilla ES-module JavaScript.

> **Boundary notice:** No backend, cryptography, AES, or LSB embedding logic lives in this folder. All security-sensitive processing, image analysis, and authoritative metrics come strictly from the FastAPI backend API.

## Six primary sections

1. **Home / Hero (`#home`)** — Concept intro, educational-prototype qualifier, separate Hide & Recover CTAs, abstract pixel-texture frame.
2. **How it works (`#how-it-works`)** — Progressive-disclosure 5-step pipeline, reverse extraction flow, plain-language LSB explanation, and recovery risks note.
3. **Hide a message (`#hide`)** — Guided `Image → Message → Review → Processing` workflow with PNG/BMP dropzone, live preview, UTF-8 byte counter, masked password toggle, non-secret review summary, and duplicate-submit protection.
4. **Recover a message (`#recover`)** — Dedicated extraction mode with integrity warning, password field, and explicit confirmation before displaying decrypted text.
5. **Results & quality (`#results`)** — Accessible slider & side-by-side comparison, safe PNG download, server-returned metric cards (PSNR, SSIM, MSE, capacity, sizes, dimensions), masked recovered text with reveal-gated copy, and collapsible metadata-only history.
6. **Contact / Project info (`#project`)** — Hackathon context, educational-use disclaimer, placeholders for unconfirmed team contact/repo links, and return-to-demo CTA.

## Verified backend contract consumed

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/health` | `GET` | Live API status pill (`API Online` / `API Offline`) |
| `/api/hide` | `POST` | `multipart/form-data` (`cover_image`, `message`, `password`) → `{ success, filename, image_base64, metrics }` |
| `/api/extract` | `POST` | `multipart/form-data` (`stego_image`, `password`) → `{ success, message }` |
| `/api/history` | `GET` | Non-secret operational metadata array (SQLite `processing_history`) |
| `/downloads/{filename}` | `GET` | Fallback lossless PNG download route |

Defaults to same-origin (`""`) when served by FastAPI (`http://127.0.0.1:8000`). If opened via `file://`, it targets `http://127.0.0.1:8000`. Override via `window.__SECUREPIXEL_CONFIG__ = { apiBaseUrl: "..." }` before `js/app.js` if hosted separately.

## Folder structure

```text
frontend/
├── index.html
├── assets/
│   ├── icons/brand-mark.svg
│   ├── images/hero-pixel-texture.svg
│   └── images/preview-placeholder.svg
├── css/
│   ├── main.css
│   ├── tokens.css
│   ├── reset.css
│   ├── typography.css
│   ├── layout.css
│   ├── components/
│   ├── sections/
│   ├── utilities.css
│   └── responsive.css
├── js/
│   ├── bundle.js       (classic non-module bundle loaded by index.html for file:// & HTTP)
│   ├── app.js
│   ├── config.js
│   ├── state/
│   ├── services/
│   ├── components/
│   ├── workflows/
│   ├── utils/
│   └── mocks/
└── README.md
```

## Opening & running locally

- **Instant preview (no backend required):** Double-click `frontend/index.html` directly in your file explorer. `js/bundle.js` runs as a classic script (avoiding `file://` ES-module CORS blocks), so all 6 sections, styling, animations, dialogs, and local file previews load immediately.
- **Full encryption/embedding/recovery:** Start the existing FastAPI backend when you want real AES-256-GCM & OpenCV processing:

```bash
cd backend
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Then open <http://127.0.0.1:8000> (or simply click the API status pill in the already-open `index.html` to reconnect).
