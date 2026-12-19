# SecurePixel

Secure Image Steganography with OpenCV & AES-256-GCM. This beginner-friendly hackathon MVP encrypts a text message before hiding it inside PNG or BMP image pixels, then extracts and decrypts it locally.

## Architecture

- **Frontend:** plain HTML5, CSS3, and vanilla JavaScript using the Fetch API.
- **Backend:** FastAPI served by Uvicorn. OpenCV and NumPy analyze image texture and edges, then use a deterministic adaptive LSB plan for embedding and extraction.
- **Encryption:** AES-256-GCM with a random 16-byte salt, random 12-byte nonce, authentication tag, and scrypt-derived 256-bit key. The password and plaintext are never written to disk.
- **Database:** SQLite through SQLAlchemy stores only operational metadata in `processing_history`.

## Folder structure

```text
securepixel/
├── backend/
│   ├── main.py
│   ├── database.py
│   ├── models.py
│   ├── schemas.py
│   ├── encryption.py
│   ├── steganography.py (algorithm lives in image_analysis.py)
│   ├── image_analysis.py
│   ├── metrics.py
│   ├── requirements.txt
│   └── uploads/
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── script.js
├── README.md
└── .gitignore
```

## Run locally

```bash
cd securepixel
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
cd backend
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Open <http://127.0.0.1:8000> in a browser. The SQLite database is created automatically on first startup. The generated images are placed in `backend/uploads/` and are not committed by the included `.gitignore`.

## Workflow

1. Upload a PNG or BMP cover image.
2. Enter a message and a password of at least eight characters.
3. The backend encrypts the UTF-8 message with AES-256-GCM.
4. A versioned binary payload stores the magic marker, version, salt, nonce, authentication tag, ciphertext length, and ciphertext.
5. OpenCV computes a texture/edge complexity score for every pixel. The deterministic plan visits complex regions first and assigns 1, 2, or 3 LSBs based on complexity.
6. The framed encrypted payload is embedded and returned as a lossless PNG.
7. Upload that PNG in the Extract card and provide the same password to authenticate and recover the original text.

## Test cases

- Successful hide then extract with the same password.
- Extract with a wrong password: should report an authentication error.
- Upload JPG or another unsupported format: should be rejected.
- Use a tiny image or an oversized message: should report insufficient capacity.
- Upload a normal PNG with no hidden payload: should report no valid message.
- Empty message: should be rejected.
- Long message: capacity should be checked before embedding.
- Download the generated PNG and upload it again to verify round-trip fidelity.
- Confirm that extracted text matches the original including Unicode characters and line breaks.
- `GET /api/health` confirms the backend is running; `GET /api/history` returns metadata only.

## Limitations

Basic LSB steganography is for educational and research use. It is not guaranteed to resist advanced steganalysis, resizing, filtering, screenshots, or lossy JPEG compression. Always keep the original cover image and use PNG/BMP outputs.
