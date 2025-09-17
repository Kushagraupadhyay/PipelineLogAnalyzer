###############################
# FastAPI Backend Image
###############################
FROM python:3.12-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
		PYTHONUNBUFFERED=1 \
		PIP_NO_CACHE_DIR=1

WORKDIR /app

# System deps (add build essentials only if needed for wheels)
RUN apt-get update && apt-get install -y --no-install-recommends \
		curl \
	&& rm -rf /var/lib/apt/lists/*

# Dependency layer
COPY requirements.txt ./
RUN pip install --upgrade pip && pip install -r requirements.txt

# Copy application source
COPY . .

# (Optional) create non-root user; comment out if port 80 binding is required without extra capabilities
# RUN useradd -m app && chown -R app:app /app
# USER app

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 CMD curl -f http://127.0.0.1:80/health || exit 1 || exit 0

# Use module form to avoid relying on uvicorn entrypoint script availability
CMD ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "80"]