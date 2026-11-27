# Bas Bolo voice service: natural Hindi voice (Swara), no API key. See app/api/tts.py
FROM python:3.12-slim
WORKDIR /srv
COPY app/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app/api/tts.py .
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s CMD python -c "import socket; socket.create_connection(('127.0.0.1', 8000), 2)" || exit 1
CMD ["python", "tts.py"]
