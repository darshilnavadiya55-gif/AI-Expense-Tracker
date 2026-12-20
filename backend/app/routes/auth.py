from asyncio import to_thread
from fastapi import Request, Response
from fastapi.responses import JSONResponse
from pymongo.errors import DuplicateKeyError
from fastapi import APIRouter, HTTPException, status, Depends
from datetime import timedelta
from app.config.settings import settings
from app.database.connection import db
from app.schemas.user import UserRegister, UserResponse
from app.schemas.auth import UserLogin, Token
from app.auth.security import get_password_hash, verify_password, create_access_token
from app.models.user import UserDB
from app.utils.helpers import serialize_doc

router = APIRouter(prefix="/auth", tags=["Authentication"])

def session_response(request, token, status_code):
    if request.headers.get("x-expense-client") != "browser":
        return {"access_token": token, "token_type": "bearer"}
    response = JSONResponse({"authenticated": True}, status_code=status_code)
    persistent = request.headers.get("x-remember") == "yes"
    response.set_cookie("expense_active", "1", path="/", secure=settings.COOKIE_SECURE,
                        samesite="strict", max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60 if persistent else None)
    response.set_cookie("expense_session", token, path="/api", httponly=True,
                        secure=settings.COOKIE_SECURE, samesite="strict",
                        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60 if persistent else None)
    return response


@router.post("/logout")
async def logout(request: Request):
    if request.headers.get("x-expense-client") != "browser":
        raise HTTPException(403, "Missing browser request header")
    response = Response(status_code=204)
    response.delete_cookie("expense_active", path="/", secure=settings.COOKIE_SECURE)
    response.delete_cookie("expense_session", path="/api", secure=settings.COOKIE_SECURE,
                           httponly=True, samesite="strict")
    return response


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
async def register(request: Request, user_in: UserRegister):
    """
    Registers a new user in the system.
    Saves a hashed password, creates database entry, and issues a JWT token.
    """
    if db.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection is offline."
        )
        
    # Check if user already exists
    existing_user = await db.db.users.find_one({"email": user_in.email})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email is already registered."
        )
        
    # Prepare user database object
    hashed_pwd = await to_thread(get_password_hash, user_in.password)
    user_db = UserDB(
        name=user_in.name,
        email=user_in.email,
        hashed_password=hashed_pwd
    )
    
    # Save to MongoDB
    try:
        result = await db.db.users.insert_one(user_db.model_dump())
    except DuplicateKeyError:
        raise HTTPException(409, "Email already registered")
    user_id = str(result.inserted_id)
    
    # Create Access Token
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user_in.email, "user_id": user_id, "version": 0},
        expires_delta=access_token_expires
    )
    
    return session_response(request, access_token, 201)

@router.post("/login", response_model=Token)
async def login(request: Request, credentials: UserLogin):
    """
    Authenticates user credentials and issues a JWT access token.
    """
    if db.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database connection is offline."
        )
        
    # Fetch user from DB
    user = await db.db.users.find_one({"email": credentials.email})
    if not user or not await to_thread(verify_password, credentials.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    # Create Access Token
    user_id = str(user["_id"])
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user["email"], "user_id": user_id, "version": user.get("session_version", 0)},
        expires_delta=access_token_expires
    )
    
    return session_response(request, access_token, 200)
