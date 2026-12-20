FROM node:24-bookworm-slim AS ui
WORKDIR /ui
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/index.html frontend/vite.config.js ./
COPY frontend/src ./src
COPY frontend/public ./public
ARG VITE_SUPPORT_EMAIL
RUN npm run build

FROM python:3.13-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PRODUCTION=true FRONTEND_DIR=/srv/dist OMP_THREAD_LIMIT=1
WORKDIR /srv
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr-eng tesseract-ocr && rm -rf /var/lib/apt/lists/*
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/app ./app
COPY --from=ui /ui/dist ./dist
USER 10001
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn app.main:app --no-access-log --limit-concurrency 32 --host 0.0.0.0 --port ${PORT:-8000}"]
