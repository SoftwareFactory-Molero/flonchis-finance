"""Hashing de contraseñas con scrypt (stdlib, sin dependencias externas)."""

import hashlib
import hmac
import os

ALGORITHM = "scrypt"
N = 2**14
R = 8
P = 1
DKLEN = 32
MAX_PASSWORD_LENGTH = 128


def hash_password(password: str) -> str:
    if not password or len(password) > MAX_PASSWORD_LENGTH:
        raise ValueError("Contraseña no válida")
    salt = os.urandom(16)
    dk = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=N,
        r=R,
        p=P,
        dklen=DKLEN,
    )
    return f"{ALGORITHM}${N}${R}${P}${salt.hex()}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algorithm, n, r, p, salt_hex, hash_hex = stored.split("$")
        if algorithm != ALGORITHM:
            return False
        dk = hashlib.scrypt(
            password.encode("utf-8"),
            salt=bytes.fromhex(salt_hex),
            n=int(n),
            r=int(r),
            p=int(p),
            dklen=len(hash_hex) // 2,
        )
        return hmac.compare_digest(dk.hex(), hash_hex)
    except (ValueError, TypeError):
        return False