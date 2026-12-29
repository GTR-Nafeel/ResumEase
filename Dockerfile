FROM node:22-slim AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM python:3.13-slim
# Tesseract reads photos and scans; LibreOffice opens old .doc files
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr libreoffice-writer-nogui && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY backend/requirements.txt backend/
RUN pip install --no-cache-dir -r backend/requirements.txt
COPY backend backend
COPY shared shared
COPY --from=web /app/dist dist
RUN useradd -m app && mkdir /data && chown app /data
USER app
ENV DATA_DIR=/data
VOLUME /data
WORKDIR /app/backend
EXPOSE 8000
# One process with threads, so the limits on password guessing are counted in one place
CMD ["sh", "-c", "python manage.py migrate && python manage.py collectstatic --noinput && gunicorn config.wsgi -b 0.0.0.0:${PORT:-8000} --workers 1 --threads 8 --timeout 120"]
