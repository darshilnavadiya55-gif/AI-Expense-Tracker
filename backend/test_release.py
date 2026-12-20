"""Run after building the frontend. Never connects to Atlas or Gemini."""
import os
from io import BytesIO
from PIL import Image
from subprocess import TimeoutExpired
import secrets
import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient

os.environ.update(PRODUCTION="true", JWT_SECRET_KEY=secrets.token_hex(32),
                  GEMINI_API_KEY="", MONGODB_URL="mongodb://localhost/test")

from app.main import app, db
from app.auth.security import get_current_user
from app.services.ocr_service import extract_text


class ScannerTests(unittest.TestCase):
    def setUp(self):
        buf = BytesIO()
        Image.new("RGB", (30, 30)).save(buf, format="PNG")
        self.content = buf.getvalue()

    @patch.dict(os.environ, OCR_ENGINE="auto")
    @patch("app.services.ocr_service.local_reader")
    @patch("app.services.ocr_service.subprocess.run")
    @patch("app.services.ocr_service.shutil.which")
    def test_scanner_selection(self, which, run, reader):
        reader.return_value.readtext.return_value = ["Cafe", "Total 24.50"]
        which.return_value = None
        self.assertEqual(extract_text(self.content), "Cafe\nTotal 24.50")
        run.assert_not_called()

        which.return_value = "/usr/bin/tesseract"
        run.return_value.stdout = b"Total 12.00"
        self.assertEqual(extract_text(self.content), "Total 12.00")
        run.side_effect = TimeoutExpired("tesseract", 25)
        self.assertEqual(extract_text(self.content), "Cafe\nTotal 24.50")


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.addCleanup(app.dependency_overrides.clear)

    def test_routes(self):
        for path in ("/", "/dashboard", "/profile", "/receipts"):
            self.assertIn('id="root"', self.client.get(path).text)
        for path in ("/docs", "/api/missing", "/uploads/private.jpg"):
            self.assertEqual(self.client.get(path).status_code, 404)

    def test_database_health(self):
        with patch.object(db, "db", AsyncMock()) as database:
            self.assertEqual(self.client.get("/healthz").status_code, 200)
            database.command.side_effect = RuntimeError()
            self.assertEqual(self.client.get("/healthz").status_code, 503)

    def test_auth_required(self):
        for path in ("/api/users/me", "/api/expenses"):
            self.assertIn(self.client.get(path).status_code, (401, 403))

    def test_invalid_upload(self):
        app.dependency_overrides[get_current_user] = lambda: {"id": "test"}
        for data, code in [(b"invalid", 422), (bytes(5242881), 413)]:
            response = self.client.post("/api/receipts/upload", files={"file": ("test.png", data)})
            self.assertEqual(response.status_code, code)

    def test_scan_is_preview(self):
        app.dependency_overrides[get_current_user] = lambda: {"id": "test"}
        with patch("app.routes.receipts.extract_text", return_value="Bakery\nGrand Total $12.34"):
            response = self.client.post("/api/receipts/upload", files={"file": ("test.png", b"mock")})
            self.assertEqual(response.json()["parsed_data"]["amount"], 12.34)
            self.assertNotIn("expense", response.json())

    def test_receipt_totals_and_partial_preview(self):
        app.dependency_overrides[get_current_user] = lambda: {"id": "test"}
        cases = [
            ("City Cafe\nCoffee 120.00\nGST 6.00", None),
            ("City Cafe\nSub Total 200\nTotal Qty 2", None),
            ("City Cafe\nTotal 200\nNet Payable\n₹ 236.00", 236),
            ("City Cafe\nAmount Due: Rs. 1,234.50", 1234.5),
            ("City Cafe\nGrand Total\n24.5", 24.5),
            ("City Cafe\nBill Amount INR 1,23,456.00", 123456),
        ]
        for text, expected in cases:
            with self.subTest(text=text), patch("app.routes.receipts.extract_text", return_value=text):
                response = self.client.post("/api/receipts/upload", files={"file": ("scan.png", b"mock")})
                self.assertEqual(response.status_code, 200)
                data = response.json()
                self.assertEqual(data["parsed_data"]["amount"], expected)
                self.assertEqual(data["receipt"]["extracted_text"], text)
                self.assertNotIn("expense", data)


class SecurityTests(unittest.TestCase):
    def test_limits_before_parsing(self):
        client = TestClient(app)
        self.addCleanup(client.close)
        result = client.post("/api/receipts/upload", content=iter([bytes(3000000), bytes(3000000)]))
        self.assertEqual(result.status_code, 413)
        self.assertEqual(client.post("/api/auth/login", content=bytes(65537)).status_code, 413)

    def test_headers_and_redaction(self):
        client = TestClient(app)
        self.addCleanup(client.close)
        result = client.post("/api/auth/register", json={"password": "test-secret"})
        self.assertEqual(result.status_code, 422)
        self.assertNotIn("test-secret", result.text)
        self.assertEqual(result.headers["cache-control"], "no-store")
        self.assertIn("frame-ancestors 'none'", result.headers["content-security-policy"])

    def test_throttle(self):
        from app.middleware.security import RequestGuard
        guard = RequestGuard(app)
        client = TestClient(guard)
        self.addCleanup(client.close)
        for _ in range(12):
            client.post("/api/auth/login", json={})
        result = client.post("/api/auth/login", json={})
        self.assertEqual(result.status_code, 429)
        self.assertIn("retry-after", result.headers)
