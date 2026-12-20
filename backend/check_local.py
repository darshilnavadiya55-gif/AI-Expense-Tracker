"""Integration checks for an isolated, disposable local server on port 8015."""
import io
import secrets
from datetime import date

import httpx
from PIL import Image, ImageDraw, ImageFont

client = httpx.Client(base_url="http://127.0.0.1:8015/api/", timeout=120, trust_env=False)


def check(method, path, code=200, **kwargs):
    response = client.request(method, path, **kwargs)
    assert response.status_code == code, (method, path, response.status_code, response.text[:250])
    if response.status_code == 204:
        return
    return response.text if "csv" in response.headers["content-type"] else response.json()


def account():
    data = dict(name="Local Tester", email=secrets.token_hex(8)+"@example.com", password=secrets.token_hex(10))
    check("POST", "auth/register", 201, json=data)
    check("POST", "auth/register", 400, json=data)
    check("POST", "auth/login", 401, json={**data, "password": "wrongpassword"})
    token = check("POST", "auth/login", json=data)["access_token"]
    return {"Authorization": "Bearer " + token}


if __name__ == "__main__":
    user, other = account(), account()
    client.headers.update(user)
    prefs = dict(name="Local Tester", budget=4300, currency="INR", darkMode=False,
                 avatar="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200")
    check("PUT", "users/me", json=prefs)
    assert prefs.items() <= check("GET", "users/me").items()
    print("Authentication and profile passed")
    item = dict(amount=18.25, category="Food", merchant="Test [Cafe]", expense_date=date.today().isoformat(),
                description="=test", payment_method="Cash")
    for invalid in [dict(amount=0), dict(expense_date="2026-02-30")]:
        check("POST", "expenses", 422, json={**item, **invalid})
    key = "expenses/" + check("POST", "expenses", 201, json=item)["id"]
    assert check("GET", key)["amount"] == 18.25
    assert check("PUT", key, json={"amount": 24.5})["amount"] == 24.5
    assert check("GET", "expenses", params={"search": "[", "category": "Food"})["total"] == 1
    assert "'=test" in check("GET", "expenses/export")
    assert check("GET", "expenses", headers=other)["total"] == 0
    for method in ["GET", "DELETE", "PUT"]:
        check(method, key, 404, headers=other, json={"amount": 42})
    print("Expense CRUD, search, CSV and isolation passed")
    for path in ["summary", "category", "weekly", "highest-category", "budget-prediction", "trends", "dashboard"]:
        check("GET", "analytics/"+path)
        check("GET", "analytics/"+path, headers=other)
        print(path, "passed")
    check("DELETE", key, 204)
    check("GET", key, 404)
    image = Image.new("RGB", (820, 300), "white")
    draw = ImageDraw.Draw(image)
    draw.multiline_text((36, 30), "CITY CAFE\nGRAND TOTAL  24.50", font=ImageFont.truetype("arial.ttf", 50),
                        fill="black", spacing=40)
    data = io.BytesIO()
    image.save(data, format="PNG")
    preview = check("POST", "receipts/upload", files={"file": ("receipt.png", data.getvalue(), "image/png")})
    print(preview["parsed_data"])
    assert preview["parsed_data"]["amount"] == 24.5
    assert check("GET", "expenses")["total"] == 0
    print("Real receipt preview passed")

    client.headers.pop("Authorization")
    client.headers["X-Expense-Client"] = "browser"
    credentials = {"name": "Test Browser", "email": secrets.token_hex(8)+"@example.com",
                   "password": secrets.token_hex(12)}
    assert check("POST", "auth/register", 201, json=credentials) == {"authenticated": True}
    assert "expense_session" in client.cookies
    check("GET", "users/me")
    check("GET", "users/me", 403, headers={"X-Expense-Client": ""})
    change = {"email": secrets.token_hex(8)+"@example.com"}
    check("PUT", "users/me", 403, json=change)
    check("PUT", "users/me", json={**change, "current_password": credentials["password"]})
    check("GET", "users/me", 401)
    check("POST", "auth/login", json={**credentials, **change})
    check("GET", "users/me")
    check("POST", "auth/logout", 204)
    assert "expense_session" not in client.cookies
    check("GET", "users/me", 401)
    print("Cookie login, credential confirmation, session invalidation and logout passed")
