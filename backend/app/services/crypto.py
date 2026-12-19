import os
import struct
from Crypto.Cipher import AES
from Crypto.Protocol.KDF import scrypt

MAGIC = b"SPX1"
VERSION = 1
SALT_SIZE = 16
NONCE_SIZE = 12
TAG_SIZE = 16
HEADER_SIZE = 4 + 1 + SALT_SIZE + NONCE_SIZE + TAG_SIZE + 4

class CryptoError(Exception):
    """Raised when an embedded payload cannot be authenticated or decoded."""

def _derive_key(password: str, salt: bytes) -> bytes:
    return scrypt(password.encode("utf-8"), salt, 32, N=2**14, r=8, p=1)

def encrypt_message(message: str, password: str) -> bytes:
    salt = os.urandom(SALT_SIZE)
    nonce = os.urandom(NONCE_SIZE)
    cipher = AES.new(_derive_key(password, salt), AES.MODE_GCM, nonce=nonce)
    ciphertext, tag = cipher.encrypt_and_digest(message.encode("utf-8"))
    return MAGIC + bytes([VERSION]) + salt + nonce + tag + struct.pack(">I", len(ciphertext)) + ciphertext

def decrypt_payload(payload: bytes, password: str) -> str:
    if len(payload) < HEADER_SIZE or payload[:4] != MAGIC or payload[4] != VERSION:
        raise CryptoError("This image does not contain a valid SecurePixel payload.")
    salt, nonce, tag = payload[5:21], payload[21:33], payload[33:49]
    length = struct.unpack(">I", payload[49:53])[0]
    ciphertext = payload[53:53 + length]
    if len(ciphertext) != length:
        raise CryptoError("The embedded payload is incomplete or corrupted.")
    try:
        cipher = AES.new(_derive_key(password, salt), AES.MODE_GCM, nonce=nonce)
        return cipher.decrypt_and_verify(ciphertext, tag).decode("utf-8")
    except (ValueError, UnicodeDecodeError) as exc:
        raise CryptoError("Incorrect password or modified image.") from exc
