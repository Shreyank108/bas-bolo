# Bas Bolo api: natural Hindi voice (/api/tts, no key) + Claude understanding (/api/brain, optional key).
FROM python:3.12-slim
WORKDIR /srv
COPY app/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app/api/tts.py app/api/brain.py api_server.py ./
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=3s CMD python -c "import socket; socket.create_connection(('127.0.0.1', 8000), 2)" || exit 1
CMD ["python", "api_server.py"]
