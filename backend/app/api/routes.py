from datetime import datetime
from pathlib import Path
import uuid
import cv2
from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.core.config import API_PREFIX, UPLOAD_DIR
from app.db.models import Member, ProcessingHistory
from app.db.session import get_db
from app.schemas import LoginRequest, RegisterRequest
from app.services.auth import (
    format_member_public,
    generate_salt,
    hash_password,
    is_valid_member_id,
    normalize_member_id,
    verify_password,
)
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
def health(response: Response):
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate"
    return {"status": "ok", "service": "SecurePixel API", "version": "1.0.0"}


@router.get("/auth/members")
def list_members(response: Response, db: Session = Depends(get_db)):
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate"
    rows = db.query(Member).order_by(Member.last_login_at.desc()).limit(50).all()
    return {"members": [format_member_public(row) for row in rows]}


@router.post("/auth/register")
def register_member(body: RegisterRequest, db: Session = Depends(get_db)):
    member_id = normalize_member_id(body.userId)
    if not is_valid_member_id(member_id):
        raise HTTPException(400, "Member ID must be 4–24 letters, digits, hyphens, or underscores.")
    password = body.password or ""
    validate_password(password)
    if db.query(Member).filter(Member.member_id == member_id).first() is not None:
        raise HTTPException(409, f'Member ID "{member_id}" is already registered. Sign in under Existing Member.')
    display_name = (body.displayName or "").strip()[:100] or member_id
    salt = generate_salt()
    pw_hash = hash_password(password, salt)
    now = datetime.utcnow()
    row = Member(
        member_id=member_id,
        display_name=display_name,
        password_salt=salt,
        password_hash=pw_hash,
        created_at=now,
        last_login_at=now,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {
        "success": True,
        "member": format_member_public(row),
        "message": f"Registered {member_id} in the shared vault database.",
    }


@router.post("/auth/login")
def login_member(body: LoginRequest, db: Session = Depends(get_db)):
    member_id = normalize_member_id(body.userId)
    password = body.password or ""
    if not member_id:
        raise HTTPException(400, "Please enter your Member ID.")
    if not password:
        raise HTTPException(400, "Please enter your password.")
    row = db.query(Member).filter(Member.member_id == member_id).first()
    if row is None:
        raise HTTPException(404, f'Member ID "{member_id}" was not found in the vault database.')
    if not verify_password(password, row.password_salt, row.password_hash):
        raise HTTPException(401, "Incorrect password for this Member ID. Please try again.")
    row.last_login_at = datetime.utcnow()
    db.commit()
    db.refresh(row)
    return {
        "success": True,
        "member": format_member_public(row),
        "message": f"Verified {member_id}.",
    }

def _process_hide(raw: bytes, filename_in: str | None, message: str, password: str):
    raw_size = len(raw)
    original = decode_image(raw, filename_in)
    del raw
    payload = encrypt_message(message, password)
    capacity = capacity_bits(original)
    if len(payload) * 8 + 32 > capacity:
        max_bytes = max(0, capacity // 8 - 4 - 53)
        raise HTTPException(400, f"Message is too large for this image. Approximate available encrypted payload: {max_bytes:,} bytes.")
    stego = embed_payload(original, payload, capacity=capacity)
    output_bytes = encode_png(stego)
    filename = f"securepixel_{uuid.uuid4().hex[:12]}.png"
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    (UPLOAD_DIR / filename).write_bytes(output_bytes)
    metrics = calculate_metrics(original, stego, raw_size, len(output_bytes), capacity)
    width, height = int(original.shape[1]), int(original.shape[0])
    return filename, output_bytes, metrics, width, height


def _process_extract(raw: bytes, filename_in: str | None, password: str):
    image = decode_image(raw, filename_in)
    del raw
    try:
        message = decrypt_payload(extract_payload(image), password)
    except (ValueError, CryptoError) as exc:
        raise HTTPException(400, str(exc)) from exc
    return message, int(image.shape[1]), int(image.shape[0])


@router.post("/hide")
async def hide_message(cover_image: UploadFile = File(...), message: str = Form(...), password: str = Form(...), db: Session = Depends(get_db)):
    if not message.strip():
        raise HTTPException(400, "Please enter a message to hide.")
    validate_password(password)
    raw = await cover_image.read()
    filename, output_bytes, metrics, width, height = await run_in_threadpool(
        _process_hide, raw, cover_image.filename, message, password
    )
    del raw
    db.add(ProcessingHistory(operation="Hide", original_filename=cover_image.filename or "cover", output_filename=filename, image_width=width, image_height=height, message_size=len(message.encode("utf-8"))))
    db.commit()
    return {"success": True, "filename": filename, "image_base64": png_data_uri(output_bytes), "metrics": metrics}

@router.post("/extract")
async def extract_message(stego_image: UploadFile = File(...), password: str = Form(...), db: Session = Depends(get_db)):
    validate_password(password)
    raw = await stego_image.read()
    message, width, height = await run_in_threadpool(
        _process_extract, raw, stego_image.filename, password
    )
    del raw
    db.add(ProcessingHistory(operation="Extract", original_filename=stego_image.filename or "stego", output_filename=None, image_width=width, image_height=height, message_size=len(message.encode("utf-8"))))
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
