from datetime import datetime, timedelta, timezone

from fastapi import (
    APIRouter,
    Depends,
    HTTPException
)

from fastapi.security import (
    HTTPBearer,
    HTTPAuthorizationCredentials
)
import asyncpg

from jose import jwt, JWTError

from passlib.context import CryptContext

from app.database.db import get_db

from app.schema.auth import (
    RegisterRequest,
    LoginRequest,
    AuthResponse,
    UserResponse
)

from app.config.settings import (
    JWT_SECRET,
    JWT_ALGORITHM,
    ACCESS_TOKEN_EXPIRE_MINUTES
)


router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)


pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto"
)

bearer = HTTPBearer()


# Password hashing
def hash_password(password: str):

    return pwd_context.hash(password)


# Password verification
def verify_password(password: str, hashed_password: str):

    return pwd_context.verify(
        password,
        hashed_password
    )


# JWT generation
def create_access_token(user_id: int):

    expires = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": str(user_id),
        "exp": expires
    }

    return jwt.encode(
        payload,
        JWT_SECRET,
        algorithm=JWT_ALGORITHM
    )


# Get current logged-in user
async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    db = Depends(get_db)
):

    try:

        payload = jwt.decode(
            credentials.credentials,
            JWT_SECRET,
            algorithms=[JWT_ALGORITHM]
        )

        user_id = int(payload.get("sub"))

    except (JWTError, TypeError, ValueError):

        raise HTTPException(
            status_code=401,
            detail="Invalid or expired login."
        )

    user = await db.fetchrow(
        "SELECT id, name, email FROM users WHERE id = $1",
        user_id
    )

    if not user:

        raise HTTPException(
            status_code=401,
            detail="User not found."
        )

    return dict(user)


# CREATE ACCOUNT
@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=201
)
async def register(
    data: RegisterRequest,
    db = Depends(get_db)
):

    email = data.email.lower()

    try:
        user = await db.fetchrow(
            """
            INSERT INTO users (name, email, password_hash)
            VALUES ($1, $2, $3)
            RETURNING id, name, email
            """,
            data.name.strip(),
            email,
            hash_password(data.password)
        )

    except asyncpg.UniqueViolationError:

        raise HTTPException(
            status_code=409,
            detail="Email already registered."
        )

    user = dict(user)

    token = create_access_token(user["id"])

    return {
        "access_token": token,
        "user": user
    }


# LOGIN
@router.post(
    "/login",
    response_model=AuthResponse
)
async def login(
    data: LoginRequest,
    db = Depends(get_db)
):

    user = await db.fetchrow(
        "SELECT id, name, email, password_hash FROM users WHERE email = $1",
        data.email.lower()
    )

    if not user or not verify_password(
        data.password,
        user["password_hash"]
    ):

        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password."
        )

    user = dict(user)

    token = create_access_token(user["id"])

    return {
        "access_token": token,
        "user": user
    }


# GET LOGGED-IN USER
@router.get(
    "/me",
    response_model=UserResponse
)
def get_me(
    user = Depends(get_current_user)
):

    return user