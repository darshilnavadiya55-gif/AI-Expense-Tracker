from typing import Literal
from hashlib import sha256
from pydantic_settings import BaseSettings
from pydantic import Field, field_validator

class Settings(BaseSettings):
    PROJECT_NAME: str = "AI Expense Tracker API"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api"

    # Server Configuration
    PORT: int = 8000
    HOST: str = "127.0.0.1"

    # Database Configuration
    MONGODB_URL: str = Field(default="mongodb://localhost:27017/expense_tracker")
    DB_NAME: str = "expense_tracker"

    # Security Configuration
    JWT_SECRET_KEY: str = Field(min_length=32)
    PRODUCTION: bool = False
    FRONTEND_DIR: str = "../frontend/dist"

    @field_validator("JWT_SECRET_KEY")
    @classmethod
    def reject_example(cls, value):
        if sha256(value.encode()).hexdigest() == "d711645b62d610f45e2114a23f014ef7e04dada3056e95c092af99d2cfc507fd":
            raise ValueError("Generate a new JWT secret")
        return value


    COOKIE_SECURE: bool = False
    JWT_ALGORITHM: Literal["HS256"] = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(1440, ge=1, le=1440)

    # AI Configuration — Gemini (optional but recommended for smart receipt parsing)
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.6-flash"

    @field_validator("GEMINI_API_KEY")
    @classmethod
    def disable_exposed_key(cls, value):
        if sha256(value.encode()).hexdigest() == "378419df18bb1217d6fc2769e301142022bef54fe6d2b4a2d3a92c244937faa0":
            return ""
        return value

    class Config:
        hide_input_in_errors = True
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"

settings = Settings()
