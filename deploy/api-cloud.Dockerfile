# Optional lighter Groq-only deployment. No local Torch fallback.
FROM python:3.12-slim
WORKDIR /app
COPY apps/api/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY apps/api/ ./
COPY ml/artifacts/model.json /models/model.json
ENV MODEL_DIR=/models MULTICROP_MODEL_DIR=/models/multicrop IMAGE_STORAGE_PATH=/app/storage CLOUD_GROQ_ONLY=1
RUN useradd --create-home agrosphere && mkdir -p /app/storage && chown -R agrosphere:agrosphere /app
USER agrosphere
EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
