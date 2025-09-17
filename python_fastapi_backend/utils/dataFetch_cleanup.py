import zipfile
import os
import redis
import logging
import shutil
import threading
from fastapi import HTTPException
from core.config import REDIS_URL, REDIS_PORT, REDIS_PASSWORD

redis_client = redis.Redis(
        host=REDIS_URL,
        port=REDIS_PORT,
        password=REDIS_PASSWORD,
        ssl=True
    )

def store_file_in_redis(file_content: bytes,filename: str,unique_id:str) -> str:
    try:
        redis_key = f"file:{unique_id}_{filename}"
        redis_client.set(redis_key,file_content,ex=3600) # Set expiration to 1 hour
        return redis_key
    except redis.RedisError as e:
        logging.error(f"Redis error: {e}")
        raise HTTPException(status_code=500,detail="Redis Internal server error in store_file_in_redis")
    except Exception as e:
        logging.error(f"Unknown error in store_file_in_redis: {e}")
        raise HTTPException(status_code=500,detail="Unknown Internal server error in store_file_in_redis")

def retrieve_and_extract_file_from_redis(redis_key:str,filename:str,extracted_files:str):
    try:
        stored_file_content = redis_client.get(redis_key)
        if not stored_file_content:
            raise HTTPException(status_code=404,detail="File not found in the server please re upload the file")
        
        # Save file locally
        with open(filename, "wb") as buffer:
            buffer.write(stored_file_content)

        # Extract the zip file
        with zipfile.ZipFile(filename, 'r') as zip_ref:
            zip_ref.extractall(extracted_files)
        
        # Remove the zip file after extraction
        os.remove(filename)

    except redis.RedisError as e:
        logging.error(f"Redis error: {e}")
        raise HTTPException(status_code=500, detail="Redis internal server error during file retrieval.")
    except zipfile.BadZipFile as e:
        logging.error(f"BadZipFile error during extraction: {e}")
        raise HTTPException(status_code=400, detail="Invalid zip file. Extraction failed.")
    except Exception as e:
        logging.error(f"Unexpected error: {e}")
        raise HTTPException(status_code=500, detail="An unexpected error occurred during file retrieval and extraction.")
        
cleanup_lock = threading.Lock()
def schedule_cleanup(unique_extracted_files_dir:str,delay_minutes:int = 30):
    try:
        def cleanup_with_lock():
            with cleanup_lock:
                #clean_up_local_files(unique_extracted_files_dir)
                try:
                    shutil.rmtree(unique_extracted_files_dir)
                except OSError as e:
                    logging.error(f"Error removing directory {unique_extracted_files_dir}: {e}")
                    raise HTTPException(status_code=500,detail="Internal server error OSError in clean_up_local_files")
                except Exception as e:
                    logging.error(f"Unexpected error during cleanup: {e}")
                    raise HTTPException(status_code=500,detail="Internal server error unwexpected error in clean_up_local_files")

        timer = threading.Timer(delay_minutes * 60,cleanup_with_lock)
        timer.start()
    except Exception as e:
        logging.error(f"Error scheduling cleanup: {e}")
        raise HTTPException(status_code=500,detail="Internal server error in schedule_cleanup")