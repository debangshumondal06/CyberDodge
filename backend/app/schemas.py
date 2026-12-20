from datetime import datetime
from typing import Optional
from pydantic import BaseModel

class Metrics(BaseModel):
    original_size_bytes: int
    stego_size_bytes: int
    mse: float
    psnr_db: float
    ssim: float
    image_width: int
    image_height: int
    capacity_bytes: int

class HideResponse(BaseModel):
    success: bool
    filename: str
    image_base64: str
    metrics: Metrics

class ExtractResponse(BaseModel):
    success: bool
    message: str

class HistoryItem(BaseModel):
    id: int
    operation: str
    original_filename: str
    output_filename: Optional[str]
    image_width: int
    image_height: int
    message_size: int
    encryption_algorithm: str
    created_at: datetime


class RegisterRequest(BaseModel):
    userId: str
    password: str
    displayName: Optional[str] = ""


class LoginRequest(BaseModel):
    userId: str
    password: str


class MemberPublic(BaseModel):
    memberId: str
    displayName: str
    createdAt: Optional[str] = None
    lastLoginAt: Optional[str] = None


class AuthResponse(BaseModel):
    success: bool
    member: MemberPublic
    message: str
