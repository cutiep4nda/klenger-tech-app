# AI Service (repo ayam-klenger-ai-service) — build context: folder repo tersebut.
# Hanya serving: model Ridge yang sudah dilatih (models/forecast_model.joblib) dimuat, tidak dilatih ulang.
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY umkm_ai ./umkm_ai
COPY models/forecast_model.joblib ./models/forecast_model.joblib
RUN useradd --uid 10001 --no-create-home ai && chown -R ai /app
USER ai
EXPOSE 8000
CMD ["python", "-m", "uvicorn", "umkm_ai.api:app", "--host", "0.0.0.0", "--port", "8000"]
