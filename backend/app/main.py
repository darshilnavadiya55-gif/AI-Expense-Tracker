import logging
from secrets import token_urlsafe
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, HTMLResponse
from app.config.settings import settings
from app.database.connection import db, connect_to_mongo, close_mongo_connection
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from app.middleware.security import RequestGuard
from app.routes import auth, users, expenses, receipts, analytics

# Configure root logger format and level
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[
        logging.StreamHandler()
    ]
)

logger = logging.getLogger("app.main")

# Lifespan context manager (replaces deprecated on_event)
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing application startup sequence...")
    await connect_to_mongo()
    yield
    logger.info("Initializing application shutdown sequence...")
    await close_mongo_connection()

# Initialize FastAPI App
app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Production-ready FastAPI backend for the AI Expense Tracker. Features receipt OCR, analytics pipelines, and AI budgeting integrations.",
    docs_url=None if settings.PRODUCTION else "/docs",
    openapi_url=None if settings.PRODUCTION else "/openapi.json",
    redoc_url="/redoc",
    lifespan=lifespan
)

app.add_middleware(RequestGuard)


@app.exception_handler(RequestValidationError)
async def validation_error(request, exc):
    # Do not echo submitted values, passwords, or multipart data.
    return JSONResponse(status_code=422, content={"detail": [
        {"msg": error["msg"], "loc": error["loc"]} for error in exc.errors()
    ]})


app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(users.router, prefix=settings.API_V1_STR)
app.include_router(expenses.router, prefix=settings.API_V1_STR)
app.include_router(receipts.router, prefix=settings.API_V1_STR)
app.include_router(analytics.router, prefix=settings.API_V1_STR)

@app.get("/healthz", include_in_schema=False)
async def health():
    try:
        await db.db.command("ping")
    except Exception:
        raise HTTPException(503, "Database unavailable")
    return {"status": "ok"}


def ad_page(page: Path, *, react=False):
    nonce = token_urlsafe(24)
    html = page.read_text(encoding="utf-8").replace("<script ", f'<script nonce="{nonce}" ')
    # React waits for the authenticated account to load before requesting ads.
    if not react:
        html = html.replace(
            "</head>",
            f'<script nonce="{nonce}" async crossorigin="anonymous" '
            'src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js'
            '?client=ca-pub-3859689268325901"></script></head>'
        )
    return HTMLResponse(html, headers={
        "Cache-Control": "no-store",
        "Content-Security-Policy": (
            f"script-src 'nonce-{nonce}' 'strict-dynamic'; "
            "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; "
            "form-action 'self'; style-src 'self' 'unsafe-inline'; "
            "img-src https: data: blob:; frame-src https:; connect-src https:"
        ),
    })


frontend = Path(settings.FRONTEND_DIR)
if settings.PRODUCTION or (frontend / "index.html").is_file():
    app.mount("/assets", StaticFiles(directory=frontend / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    async def frontend_page(path: str):
        if path in {"favicon.svg", "robots.txt", "ads.txt", "sitemap.xml", "budget.js", "reading.css"}:
            return FileResponse(frontend / path)
        if path in {"about", "privacy", "terms", "contact", "calculator", "blog"} or (
            path.startswith("blog/") and path[5:].replace("-", "").isalpha()
            and path.isascii() and len(path) < 100
        ):
            page = frontend / (path + ".html")
            if page.is_file() and settings.PRODUCTION:
                return ad_page(page)
            if page.is_file():
                return FileResponse(page)
            raise HTTPException(404)
        if path not in {"", "login", "register", "dashboard", "add-expense",
                        "receipts", "analytics", "profile"}:
            raise HTTPException(404)
        if settings.PRODUCTION and path in {"", "dashboard", "analytics"}:
            return ad_page(frontend / "index.html", react=True)
        return FileResponse(frontend / "index.html", headers={"Cache-Control": "no-cache"})
