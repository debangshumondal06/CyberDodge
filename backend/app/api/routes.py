from pathlib import Path
import uuid
import cv2
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.core.config import API_PREFIX, UPLOAD_DIR
from app.db.models import ProcessingHistory
from app.db.session import get_db
from app.services.crypto import CryptoError, decrypt_payload, encrypt_message
from app.services.image_analysis import capacity_bits, embed_payload, extract_payload
from app.services.image_io import decode_image, encode_png
from app.services.metrics import calculate_metrics
from app.services.presentation import format_history_row, png_data_uri

router = APIRouter(prefix=API_PREFIX)

def validate_password(password: str) -> None:
    if len(password) < 8:
        raise HTTPException(400, "Password must be at least 8 characters.")

@router.get("/health")
def health():
    return {"status": "ok", "service": "SecurePixel API", "version": "1.0.0"}

@router.post("/hide")
async def hide_message(cover_image: UploadFile = File(...), message: str = Form(...), password: str = Form(...), db: Session = Depends(get_db)):
    if not message.strip():
        raise HTTPException(400, "Please enter a message to hide.")
    validate_password(password)
    raw = await cover_image.read()
    original = decode_image(raw, cover_image.filename)
    payload = encrypt_message(message, password)
    capacity = capacity_bits(original)
    if len(payload) * 8 + 32 > capacity:
        max_bytes = max(0, capacity // 8 - 4 - 53)
        raise HTTPException(400, f"Message is too large for this image. Approximate available encrypted payload: {max_bytes:,} bytes.")
    stego = embed_payload(original, payload)
    output_bytes = encode_png(stego)
    filename = f"securepixel_{uuid.uuid4().hex[:12]}.png"
    UPLOAD_DIR.mkdir(exist_ok=True)
    (UPLOAD_DIR / filename).write_bytes(output_bytes)
    metrics = calculate_metrics(original, stego, len(raw), len(output_bytes), capacity)
    db.add(ProcessingHistory(operation="Hide", original_filename=cover_image.filename or "cover", output_filename=filename, image_width=original.shape[1], image_height=original.shape[0], message_size=len(message.encode("utf-8"))))
    db.commit()
    return {"success": True, "filename": filename, "image_base64": png_data_uri(output_bytes), "metrics": metrics}

@router.post("/extract")
async def extract_message(stego_image: UploadFile = File(...), password: str = Form(...), db: Session = Depends(get_db)):
    validate_password(password)
    image = decode_image(await stego_image.read(), stego_image.filename)
    try:
        message = decrypt_payload(extract_payload(image), password)
    except (ValueError, CryptoError) as exc:
        raise HTTPException(400, str(exc)) from exc
    db.add(ProcessingHistory(operation="Extract", original_filename=stego_image.filename or "stego", output_filename=None, image_width=image.shape[1], image_height=image.shape[0], message_size=len(message.encode("utf-8"))))
    db.commit()
    return {"success": True, "message": message}

@router.get("/history")
def history(db: Session = Depends(get_db)):
    rows = db.query(ProcessingHistory).order_by(ProcessingHistory.created_at.desc()).limit(50).all()
    return [format_history_row(row) for row in rows]

@router.get("/downloads/{filename}")
def download(filename: str):
    from fastapi.responses import FileResponse
    safe = Path(filename).name
    path = UPLOAD_DIR / safe
    if not path.exists():
        raise HTTPException(404, "File not found.")
    return FileResponse(path, media_type="image/png", filename=safe)
