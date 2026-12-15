"""Unit tests for JWT verification and ownership enforcement."""

from uuid import uuid4

import jwt
import pytest

from app.config import Settings
from app.core.exceptions import AuthenticationError, AuthorizationError
from app.core.security import assert_resource_owner, verify_jwt_token
from tests.conftest import TEST_JWT_SECRET, create_test_jwt


def test_verify_valid_jwt_extracts_user() -> None:
    user_id = uuid4()
    token = create_test_jwt(user_id=user_id, email="researcher@datamind.ai")
    settings = Settings(SUPABASE_JWT_SECRET=TEST_JWT_SECRET)

    user = verify_jwt_token(token, settings)

    assert user.id == user_id
    assert user.email == "researcher@datamind.ai"
    assert user.display_name == "Test Analyst"


def test_verify_expired_jwt_raises_authentication_error() -> None:
    token = create_test_jwt(expired=True)
    settings = Settings(SUPABASE_JWT_SECRET=TEST_JWT_SECRET)

    with pytest.raises(AuthenticationError, match="expired"):
        verify_jwt_token(token, settings)


def test_verify_tampered_jwt_raises_authentication_error() -> None:
    token = create_test_jwt(secret="wrong-secret-key-of-sufficient-length-32")
    settings = Settings(SUPABASE_JWT_SECRET=TEST_JWT_SECRET)

    with pytest.raises(AuthenticationError):
        verify_jwt_token(token, settings)


def test_verify_alg_none_rejected() -> None:
    token = jwt.encode({"sub": str(uuid4()), "exp": 9999999999}, key="", algorithm="none")
    settings = Settings(SUPABASE_JWT_SECRET=TEST_JWT_SECRET)

    with pytest.raises(AuthenticationError):
        verify_jwt_token(token, settings)


def test_assert_resource_owner_blocks_cross_user_access() -> None:
    owner_id = uuid4()
    other_id = uuid4()
    token = create_test_jwt(user_id=other_id)
    settings = Settings(SUPABASE_JWT_SECRET=TEST_JWT_SECRET)
    user = verify_jwt_token(token, settings)

    assert_resource_owner(other_id, user)
    with pytest.raises(AuthorizationError):
        assert_resource_owner(owner_id, user)
