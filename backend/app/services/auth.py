import hmac
import os
import re
from Crypto.Protocol.KDF import scrypt

MEMBER_ID_RE = re.compile(r"^[A-Z0-9_-]{4,24}$")
SALT_BYTES = 16
KEY_BYTES = 32


def normalize_member_id(raw: str) -> str:
    return re.sub(r"[^A-Z0-9_-]", "", str(raw or "").strip().upper())


def is_valid_member_id(member_id: str) -> bool:
    return bool(MEMBER_ID_RE.match(member_id))


def generate_salt() -> str:
    return os.urandom(SALT_BYTES).hex()


def hash_password(password: str, salt_hex: str) -> str:
    salt = bytes.fromhex(salt_hex)
    derived = scrypt(password.encode("utf-8"), salt, KEY_BYTES, N=2**14, r=8, p=1)
    return derived.hex()


def verify_password(password: str, salt_hex: str, expected_hash_hex: str) -> bool:
    try:
        candidate = hash_password(password, salt_hex)
    except Exception:
        return False
    return hmac.compare_digest(candidate, expected_hash_hex)


def format_member_public(row) -> dict:
    return {
        "memberId": row.member_id,
        "displayName": row.display_name,
        "createdAt": row.created_at.isoformat() if row.created_at else None,
        "lastLoginAt": row.last_login_at.isoformat() if row.last_login_at else None,
    }
