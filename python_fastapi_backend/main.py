import os
from fastapi import FastAPI
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.middleware.cors import CORSMiddleware
import logging
from api import upload_router, timeline_router, tasklog_router

app = FastAPI()
app.add_middleware(GZipMiddleware, minimum_size=1024)

# Dynamic CORS: read comma-separated list from ALLOWED_ORIGINS env var.
raw_origins = os.getenv("ALLOWED_ORIGINS", "")
origins = [o.strip() for o in raw_origins.split(",") if o.strip()]

if not origins:
    # Provide a safe default for local development; DO NOT use '*' in production unless absolutely required.
    origins = ["http://localhost:3000"]
    logging.warning("ALLOWED_ORIGINS env var not set or empty; defaulting CORS origins to %s", origins)
else:
    logging.info("Configured CORS origins: %s", origins)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Health endpoint for container/platform probes
@app.get("/health")
def health():
    return {"status": "ok"}

# Root endpoint (some Azure platform probes or external scanners hit '/')
# Return a simple 200 instead of 404 noise in logs.
@app.get("/")
def root():
    return {"service": "PipelineLogAnalyzer Backend", "health": "ok", "docs": "/docs"}

# Configure logging (placed after potential logging usage above to ensure basicConfig still applies)
logging.basicConfig(level=logging.INFO)

# Routes
app.include_router(upload_router, prefix="/api")
app.include_router(timeline_router, prefix="/api")
app.include_router(tasklog_router, prefix="/api")