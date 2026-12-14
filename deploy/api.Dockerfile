FROM python:3.12-slim AS doctor-export
WORKDIR /build
COPY apps/api/requirements-ml.txt /tmp/requirements-ml.txt
RUN pip install --no-cache-dir -r /tmp/requirements-ml.txt --index-url https://download.pytorch.org/whl/cpu
COPY ml/doctor/requirements-export.txt /tmp/requirements-export.txt
RUN pip install --no-cache-dir -r /tmp/requirements-export.txt
COPY scripts/install_doctor_models.py scripts/install_doctor_models.py
COPY apps/api/app/doctor_catalog.json apps/api/app/doctor_catalog.json
RUN python scripts/install_doctor_models.py --output /models/multicrop

FROM python:3.12-slim AS runtime
WORKDIR /app
COPY apps/api/requirements*.txt ./
RUN pip install --no-cache-dir -r requirements.txt
RUN pip install --no-cache-dir -r requirements-ml.txt --index-url https://download.pytorch.org/whl/cpu
COPY apps/api/ ./
# Isolated SQLite test fixture; no live database or service credentials are used.
RUN python -m pytest -q tests/test_market_auth.py::test_session_controls_keep_current_and_other_accounts tests/test_doctor_reliability.py::test_explicit_supported_leaf_has_local_outage_fallback tests/test_doctor_reliability.py::test_auto_crop_never_uses_expanded_fallback tests/test_soil_insights.py tests/test_soil_measurements.py tests/test_soil_report.py tests/test_weather_resilience.py tests/test_weather_quota.py tests/test_irrigation.py tests/test_flood_forecast.py tests/test_weather_alerts.py
COPY --from=doctor-export /models/multicrop /models/multicrop
ENV MODEL_DIR=/models MULTICROP_MODEL_DIR=/models/multicrop IMAGE_STORAGE_PATH=/app/storage
RUN useradd --create-home agrosphere && mkdir -p /app/storage && chown -R agrosphere:agrosphere /app
USER agrosphere
EXPOSE 8000
CMD ["sh","-c","alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]

FROM runtime AS field-watch
USER root
RUN pip install --no-cache-dir -r requirements-field-watch.txt
USER agrosphere
CMD ["python", "-m", "app.field_watch_worker"]

FROM runtime AS hosted
USER root
COPY ml/artifacts/model.json /models/model.json
COPY deploy/fetch_model.py /tmp/fetch_model.py
RUN python /tmp/fetch_model.py
USER agrosphere
