"""Serve the built app using backend/.env. Keep --check isolated from Atlas."""
import os
import secrets
import shutil
import socket
import subprocess
import sys
import time
from tempfile import TemporaryDirectory
from pathlib import Path

import uvicorn

root = Path(__file__).resolve().parent
os.chdir(root)
if not (root.parent / "frontend/dist/index.html").is_file():
    sys.exit("Build the frontend first with npm run build in frontend.")
if not shutil.which("tesseract") and (Path.home() / ".EasyOCR/model/english_g2.pth").exists():
    os.environ.setdefault("OCR_ENGINE", "easyocr")
if "--check" not in sys.argv:
    from app.config.settings import settings

    uvicorn.run("app.main:app", host=settings.HOST, port=settings.PORT)
    sys.exit(0)

# Integration checks create disposable accounts and must never use the configured database.
mongo = shutil.which("mongod") or next(Path("C:/Program Files/MongoDB/Server").glob("*/bin/mongod.exe"), None)
if not mongo:
    sys.exit("Install MongoDB Community Server or put mongod on PATH.")
for port in (27195, 8015):
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", port))
scratch = TemporaryDirectory() if "--check" in sys.argv else None
data = Path(scratch.name) if scratch else root / "uploads/local-preview"
data.mkdir(parents=True, exist_ok=True)
os.environ.update(MONGODB_URL="mongodb://127.0.0.1:27195/expense_preview",
                  GEMINI_API_KEY="", COOKIE_SECURE="false", JWT_SECRET_KEY=secrets.token_hex(32),
                  FRONTEND_DIR="../frontend/dist", PRODUCTION="true")
process = subprocess.Popen([str(mongo), "--dbpath", str(data), "--port", "27195",
                            "--bind_ip", "127.0.0.1", "--logpath", str(data / "mongo.log")])
try:
    for _ in range(100):
        if process.poll() is not None:
            sys.exit("MongoDB startup failed. Check uploads/local-preview/mongo.log.")
        with socket.socket() as sock:
            sock.settimeout(0.1)
            if sock.connect_ex(("127.0.0.1", 27195)) == 0:
                break
        time.sleep(0.1)
    else:
        sys.exit("MongoDB did not become ready.")
    import runpy
    import threading
    import httpx

    server = uvicorn.Server(uvicorn.Config("app.main:app", host="127.0.0.1", port=8015))
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()
    try:
        for _ in range(200):
            if server.started:
                break
            time.sleep(0.1)
        assert server.started
        with httpx.Client(base_url="http://127.0.0.1:8015", trust_env=False) as client:
            assert client.get("/healthz").json() == {"status": "ok"}
            assert 'id="root"' in client.get("/dashboard").text
        runpy.run_path("check_local.py", run_name="__main__")
    finally:
        server.should_exit = True
        thread.join(timeout=10)
finally:
    if process.poll() is None:
        from pymongo import MongoClient
        from pymongo.errors import AutoReconnect
        try:
            with MongoClient("mongodb://127.0.0.1:27195", serverSelectionTimeoutMS=1500) as client:
                if client.admin.command("serverStatus")["pid"] == process.pid:
                    client.admin.command("shutdown", force=True)
        except AutoReconnect:
            pass
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            process.terminate()
