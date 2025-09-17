import os
from dotenv import load_dotenv

load_dotenv('.env.local')

REDIS_URL = os.getenv('REDIS_URL')
REDIS_PORT = int(os.getenv('REDIS_PORT',6380))
REDIS_PASSWORD = os.getenv('REDIS_PASSWORD')

if not REDIS_URL or not REDIS_PASSWORD:
    raise ValueError('Redis configuration is missing REDIS_URL or REDIS_PASSWORD environment variable not set')