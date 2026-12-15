"""Authentication, password hashing, JWT verification, and resource ownership checks."""

import hashlib
import hmac
import secrets
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from functools import lru_cache
from uuid import UUID

import jwt
from jwt import PyJWKClient

from app.config import Settings
from app.core.exceptions import AuthenticationError, AuthorizationError


@dataclass(frozen=True, slots=True)
class AuthenticatedUser:
    """Verified identity extracted from a signed JWT."""

    id: UUID
    email: str | None = None
    display_name: str | None = None
    role: str = "authenticated"


def hash_password(password: str) -> str:
    """Hash a plaintext password using salted scrypt (N=16384, r=8, p=1)."""
    salt = secrets.token_bytes(16)
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=2**14,
        r=8,
        p=1,
        dklen=32,
    )
    return f"scrypt$16384$8$1${salt.hex()}${derived.hex()}"


def verify_password(password: str, stored_hash: str | None) -> bool:
    """Verify a plaintext password against a stored scrypt digest in constant time."""
    if not stored_hash:
        return False
    parts = stored_hash.split("$")
    if len(parts) != 6 or parts[0] != "scrypt":
        return False
    try:
        n = int(parts[1])
        r = int(parts[2])
        p = int(parts[3])
        salt = bytes.fromhex(parts[4])
        expected = bytes.fromhex(parts[5])
    except ValueError:
        return False

    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=n,
        r=r,
        p=p,
        dklen=len(expected),
    )
    return hmac.compare_digest(derived, expected)


def issue_access_token(
    *,
    user_id: UUID,
    email: str,
    display_name: str | None,
    settings: Settings,
) -> str:
    """Mint a signed HS256 JWT for verified local PostgreSQL authentication."""
    secret = settings.effective_hs256_secret
    if not secret:
        raise AuthenticationError("JWT signing secret is not configured on the server.")

    now = datetime.now(UTC)
    exp = now + timedelta(minutes=settings.LOCAL_JWT_EXPIRE_MINUTES)
    payload = {
        "sub": str(user_id),
        "email": email,
        "role": "authenticated",
        "aud": settings.JWT_AUDIENCE,
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
        "user_metadata": {"display_name": display_name} if display_name else {},
    }
    return jwt.encode(payload, secret, algorithm="HS256")


@lru_cache(maxsize=8)
def _get_jwks_client(jwks_url: str) -> PyJWKClient:
    return PyJWKClient(jwks_url, cache_keys=True)


def verify_jwt_token(token: str, settings: Settings) -> AuthenticatedUser:
    """Verify a Bearer JWT using HS256 secret or asymmetric Supabase JWKS.

    Never accepts unverified tokens or caller-supplied user IDs without cryptographic verification.
    """
    if not token or not token.strip():
        raise AuthenticationError("Missing bearer token.")

    try:
        unverified_header = jwt.get_unverified_header(token)
    except jwt.InvalidTokenError as exc:
        raise AuthenticationError("Malformed authentication token.") from exc

    alg = str(unverified_header.get("alg", "")).upper()
    if alg in {"NONE", ""}:
        raise AuthenticationError("Unsupported token algorithm.")

    decode_options = {
        "verify_signature": True,
        "require": ["sub", "exp"],
    }

    try:
        if alg.startswith("HS"):
            secret = settings.effective_hs256_secret
            if not secret:
                raise AuthenticationError(
                    "JWT verification secret is not configured on the server."
                )
            payload = jwt.decode(
                token,
                secret,
                algorithms=[alg],
                audience=settings.JWT_AUDIENCE,
                options=decode_options,
            )
        elif alg.startswith(("RS", "ES", "PS")):
            jwks_url = settings.resolved_jwks_url
            if not jwks_url:
                raise AuthenticationError("JWKS endpoint is not configured for asymmetric JWTs.")
            signing_key = _get_jwks_client(jwks_url).get_signing_key_from_jwt(token)
            payload = jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                audience=settings.JWT_AUDIENCE,
                options=decode_options,
            )
        else:
            raise AuthenticationError(f"Unsupported JWT signing algorithm: {alg}.")
    except jwt.ExpiredSignatureError as exc:
        raise AuthenticationError("Authentication token has expired.") from exc
    except jwt.InvalidAudienceError as exc:
        raise AuthenticationError("Invalid token audience.") from exc
    except jwt.InvalidTokenError as exc:
        raise AuthenticationError("Invalid authentication token.") from exc

    sub = payload.get("sub")
    try:
        user_id = UUID(str(sub))
    except (TypeError, ValueError) as exc:
        raise AuthenticationError("Token subject must be a valid UUID.") from exc

    user_metadata = payload.get("user_metadata") or {}
    if not isinstance(user_metadata, dict):
        user_metadata = {}

    display_name = (
        user_metadata.get("display_name")
        or user_metadata.get("full_name")
        or user_metadata.get("name")
    )
    email = payload.get("email")

    return AuthenticatedUser(
        id=user_id,
        email=str(email) if email else None,
        display_name=str(display_name) if display_name else None,
        role=str(payload.get("role") or "authenticated"),
    )


def assert_resource_owner(resource_owner_id: UUID, current_user: AuthenticatedUser) -> None:
    """Enforce strict ownership isolation across multi-tenant records."""
    if resource_owner_id != current_user.id:
        raise AuthorizationError()
