# Padi as one service: FastAPI answers /api and also serves the built page.

FROM node:24-slim AS page
WORKDIR /page
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.14-slim
WORKDIR /app
# PADI_LIVE turns the test routes off and serves the page.
ENV PADI_LIVE=on PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ backend/
COPY --from=page /page/dist frontend/dist
# Padi runs as an ordinary user, who can only write to the sound cache.
RUN useradd --no-create-home padi && mkdir .cache && chown padi .cache
USER padi
# Render says which port to use. One worker, to stay well under 512 MB and to keep one count
# of the credits. No access log, because the addresses hold the words on people's signs.
CMD ["sh", "-c", "exec uvicorn backend.main:app --host 0.0.0.0 --port ${PORT:-10000} --no-access-log"]
