from datetime import datetime, timedelta, timezone
from typing import Optional
from jose import JWTError, jwt
import bcrypt
from fastapi import Request, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from bson import ObjectId
from app.config.settings import settings
from app.database.connection import db
from app.schemas.auth import TokenData
from app.utils.helpers import serialize_doc

# Setup Bearer token scheme
security_scheme = HTTPBearer(auto_error=False)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies a plain text password against the stored bcrypt hash."""
    try:
        pwd_bytes = plain_password.encode('utf-8')
        hashed_bytes = hashed_password.encode('utf-8')
        return bcrypt.checkpw(pwd_bytes, hashed_bytes)
    except Exception:
        return False

def get_password_hash(password: str) -> str:
    """Generates a bcrypt hash of a plain text password."""
    pwd_bytes = password.encode('utf-8')
    if len(pwd_bytes) > 72:
        raise HTTPException(422, "Password must fit within 72 UTF-8 bytes.")
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(pwd_bytes, salt)
    return hashed.decode('utf-8')

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """
    Generates a secure JSON Web Token (JWT) with standard payloads.
    """
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return encoded_jwt

async def get_current_user(request: Request, credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme)) -> dict:
    """
    FastAPI dependency to extract and validate the JWT token.
    Returns the serialized active User dict from MongoDB.
    Raises HTTPException (401 Unauthorized) if token validation fails.
    """
    token = credentials.credentials if credentials else request.cookies.get("expense_session")
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    try:
        if not token:
            raise credentials_exception
        if not credentials and request.headers.get("x-expense-client") != "browser":
            raise HTTPException(403, "Missing browser request header")
        # Decode JWT
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM], options={"require_exp": True})
        email: str = payload.get("sub")
        user_id: str = payload.get("user_id")
        
        if not isinstance(email, str) or not isinstance(user_id, str) or not ObjectId.is_valid(user_id):
            raise credentials_exception
            
        token_data = TokenData(email=email, user_id=user_id)
    except JWTError:
        raise credentials_exception
        
    # Query MongoDB for user
    if db.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection is not initialized."
        )
        
    user = await db.db.users.find_one({"_id": ObjectId(token_data.user_id)})
    if (user is None or user["email"] != email
            or user.get("session_version", 0) != payload.get("version")):
        raise credentials_exception
        
    return serialize_doc(user)
