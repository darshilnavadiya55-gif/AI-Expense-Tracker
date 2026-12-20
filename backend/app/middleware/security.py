from collections import OrderedDict
from time import monotonic

from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse

from app.config.settings import settings


class RequestGuard:
    """Per-worker limits for the single-process container. Never parse forwarded IPs here."""
    def __init__(self, app):
        self.app = app
        self.windows = OrderedDict()

    def throttled(self, key, maximum):
        now = monotonic()
        start, count = self.windows.get(key, (now, 0))
        if now - start >= 60:
            start, count = now, 0
        self.windows[key] = (start, count + 1)
        self.windows.move_to_end(key)
        if len(self.windows) > 10000:
            self.windows.popitem(last=False)
        return count >= maximum

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        path = scope["path"].rstrip("/")
        api = path.startswith(settings.API_V1_STR + "/")

        async def secured(message):
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers["X-Content-Type-Options"] = "nosniff"
                headers["X-Frame-Options"] = "DENY"
                headers["Referrer-Policy"] = "no-referrer"
                if api:
                    headers["Cache-Control"] = "no-store"
                if settings.PRODUCTION and "content-security-policy" not in headers:
                    headers["Content-Security-Policy"] = (
                        "default-src 'self'; object-src 'none'; base-uri 'none'; "
                        "frame-ancestors 'none'; form-action 'self'; "
                        "img-src 'self' data: blob: https://images.unsplash.com; "
                        "style-src 'self' 'unsafe-inline'"
                    )
            await send(message)

        async def reject(status, detail):
            headers = {"Retry-After": "60"} if status == 429 else {}
            await JSONResponse({"detail": detail}, status, headers)(scope, receive, secured)

        if not api:
            return await self.app(scope, receive, secured)

        route = path[len(settings.API_V1_STR):]
        upload = route == "/receipts/upload"
        maximum = {
            "/auth/login": 12, "/auth/register": 6,
            "/receipts/upload": 12, "/analytics/budget-prediction": 10,
            "/expenses/export": 10,
        }.get(route)
        if route == "/users/me" and scope["method"] == "PUT":
            maximum = 12
        if maximum:
            client = (scope.get("client") or ("unknown",))[0]
            if self.throttled((client, route), maximum):
                return await reject(429, "Too many requests. Retry in one minute.")

        if scope["method"] not in {"POST", "PUT", "PATCH"}:
            return await self.app(scope, receive, secured)
        limit = 5 * 1024 * 1024 + 65536 if upload else 65536
        length = Headers(scope=scope).get("content-length")
        if length and (not length.isdecimal() or len(length) > 10 or int(length) > limit):
            return await reject(413, "Request too large.")
        # Enforce the same ceiling for chunked requests before multipart parsing.
        body = bytearray()
        while True:
            event = await receive()
            if event["type"] == "http.disconnect":
                return
            chunk = event.get("body", b"")
            if len(body) + len(chunk) > limit:
                return await reject(413, "Request too large.")
            body.extend(chunk)
            if not event.get("more_body"):
                break

        async def replay():
            nonlocal body
            if body is None:
                return await receive()
            data, body = bytes(body), None
            return {"type": "http.request", "body": data, "more_body": False}

        await self.app(scope, replay, secured)
