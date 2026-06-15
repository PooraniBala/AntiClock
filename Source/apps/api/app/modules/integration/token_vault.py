"""Token vault — AES-256 (Fernet) encryption for integration tokens."""
import base64
import hashlib
from cryptography.fernet import Fernet

from app.core.config import get_settings


def _get_fernet() -> Fernet:
    settings = get_settings()
    key = hashlib.sha256(settings.secret_key.encode()).digest()
    return Fernet(base64.urlsafe_b64encode(key))


def encrypt_token(plain: str) -> str:
    """Encrypt a plain-text token; returns a url-safe base64 string."""
    f = _get_fernet()
    return f.encrypt(plain.encode()).decode()


def decrypt_token(cipher: str) -> str:
    """Decrypt an encrypted token back to plain text."""
    f = _get_fernet()
    return f.decrypt(cipher.encode()).decode()
