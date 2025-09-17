import os
import logging
import uuid
import threading
from fastapi import APIRouter , File , UploadFile , HTTPException
from utils.dataFetch_cleanup import store_file_in_redis,retrieve_and_extract_file_from_redis,schedule_cleanup
from .timeline import calculate_file_time_difference

router = APIRouter()

# Simple in-process caches to avoid re-parsing on repeated tab visits within the same backend process lifespan.
_AGENT_CACHE = {}
_ERROR_CACHE = {}
_YAML_CACHE = {}
_TIMELINE_CACHE = {}
_TASKLOG_INDEX = {}
_PREPROCESS_STATUS = {}  # key -> {timeline_ready, tasklog_index_ready, error}

def extract_agent_yaml_details(unique_extracted_files_dir:str):
    agent_details = {}
    yaml_content = None
    for root, _ , files in os.walk(unique_extracted_files_dir):
           for each_filename in files:
               file_path = os.path.join(root,each_filename)
               if "__MACOSX" in file_path:
                   continue  # Skips AppleDoube files
               elif  file_path.endswith(".txt") or file_path.endswith(".log"):
                   if "1_initialize" in file_path.lower():
                     try:
                         with open(file_path,'r',encoding='utf-8') as f:
                             lines=f.readlines()
                             if any("Hosted Agent" in line or "Azure Pipelines" in line for line in lines):
                                 agent_type="Microsoft Hosted Agent"
                                 agent_version = agent_image = agent_software = agent_image_version = "Unknown"
                                 for i,line in enumerate(lines): 
                                     #logging.info(f"ms hosted agent initialize job file Line: {line}")    
                                     if "Current agent version:" in line:
                                         agent_version = line.split("Current agent version:",1)[1].strip()
                                     if "Image:" in line:
                                         agent_image = line.split("Image:",1)[1].strip()
                                     if "Included Software:" in line:
                                         agent_software = line.split("Included Software:",1)[1].strip()
                                     if "Image Release:" in line:
                                         agent_image_version = line.split("Image Release:",1)[1].strip()
                                 
                                 relative_path = file_path.split(unique_extracted_files_dir,1)[1].lstrip(os.sep)
                                 if relative_path not in agent_details:
                                     agent_details[relative_path] = []
                                     agent_details[relative_path].append(
                                         f"Agent Type: {agent_type}\n"
                                         f"Agent Version: {agent_version}\n"
                                         f"Agent Image: {agent_image}\n"
                                         f"Included Software: {agent_software}\n"
                                         f"Image Version: {agent_image_version}" 
                                     )
                             elif any("Managed DevOps Pool" in line for line in lines):
                                 agent_type="Managed DevOps Pool"
                                 agent_version = agent_sku = agent_image = agent_image_version = agent_ip = "Unknown"
                                 for i,line in enumerate(lines): 
                                     if "Current agent version:" in line:
                                         agent_version=line.split("Current agent version:",1)[1].strip()
                                     if "SKU:" in line:
                                         agent_sku=line.split("SKU:",1)[1].strip()
                                     if "Image:" in line:
                                         agent_image=line.split("Image:",1)[1].strip()
                                     if "Image Version:" in line:
                                         agent_image_version=line.split("Image Version:",1)[1].strip()
                                     if "IP:" in line:
                                         agent_ip=line.split("IP:",1)[1].strip()

                                 relative_path = file_path.split(unique_extracted_files_dir,1)[1].lstrip(os.sep)
                                 if relative_path not in agent_details:
                                     agent_details[relative_path] = []
                                     agent_details[relative_path].append(
                                         f"Agent Type: {agent_type}\n"
                                         f"Agent Version: {agent_version}\n"
                                         f"Agent SKU: {agent_sku}\n"
                                         f"Agent Image: {agent_image}\n"
                                         f"Image Version: {agent_image_version}\n"
                                         f"Agent IP: {agent_ip}" 
                                     )
                             elif any("Agent running as: 'AzDevOps'" in line for line in lines):
                                 agent_type="VMSS Agent"
                                 agent_version = agent_name = agent_machine_name = "Unknown"
                                 for i,line in enumerate(lines): 
                                     if "Current agent version:" in line:
                                         agent_version=line.split("Current agent version:",1)[1].strip()
                                     if "Agent name:" in line:
                                         agent_name=line.split("Agent name:",1)[1].strip()
                                     if "Agent machine name:" in line:
                                         agent_machine_name=line.split("Agent machine name:",1)[1].strip()

                                 relative_path = file_path.split(unique_extracted_files_dir,1)[1].lstrip(os.sep)
                                 if relative_path not in agent_details:
                                     agent_details[relative_path] = []
                                     agent_details[relative_path].append(
                                         f"Agent Type: {agent_type}\n"
                                         f"Agent Version: {agent_version}\n"
                                         f"Agent Name: {agent_name}\n"
                                         f"Agent Machine Name: {agent_machine_name}" 
                                     )
                             else:
                                 agent_type="Self Hosted Agent"
                                 agent_version = agent_name = agent_machine_name = "Unknown"
                                 for i,line in enumerate(lines): 
                                     if "Current agent version:" in line:
                                         agent_version=line.split("Current agent version:",1)[1].strip()
                                     if "Agent name:" in line:
                                         agent_name=line.split("Agent name:",1)[1].strip()
                                     if "Agent machine name:" in line:
                                         agent_machine_name=line.split("Agent machine name:",1)[1].strip()

                                 relative_path = file_path.split(unique_extracted_files_dir,1)[1].lstrip(os.sep)
                                 if relative_path not in agent_details:
                                     agent_details[relative_path] = []
                                     agent_details[relative_path].append(
                                         f"Agent Type: {agent_type}\n"
                                         f"Agent Version: {agent_version}\n"
                                         f"Agent Name: {agent_name}\n" 
                                         f"Agent Machine Name: {agent_machine_name}" 
                                     )
                     except UnicodeDecodeError as e:
                         logging.error(f"UnicodeDecodeError in reading file in extract_agent_yaml_details - part1 {file_path}: {e}")
                         raise HTTPException(status_code=500, detail="Internal server error in extract_agent_yaml_details - part1")
                     except Exception as e:
                         logging.error(f"Unexpected error in reading file in extract_agent_yaml_details - part1 {file_path}: {e}")
                         raise HTTPException(status_code=500, detail="Internal server error in extract_agent_yaml_details - part1")
                   
               elif file_path.endswith(".yaml") or file_path.endswith(".yml"):
                   try:
                       with open(file_path, 'r', encoding='utf-8') as f:
                           yaml_content = f.read()
                   except UnicodeDecodeError as e:
                       logging.error(f"UnicodeDecodeError in reading yaml file in extract_agent_yaml_details - part2 {file_path}: {e}")
                       raise HTTPException(status_code=500, detail="Internal server error in extract_agent_yaml_details - part2")
                   except Exception as e:
                         logging.error(f"Unexpected error in reading file in extract_agent_yaml_details - part2 {file_path}: {e}")
                         raise HTTPException(status_code=500, detail="Internal server error in extract_agent_yaml_details - part2 ") 
    if yaml_content is None:
            yaml_content="No yaml files found in the uploaded zip file. Please make sure the zip file is a debug log of a yaml pipeline and not of a classic build or classic release pipeline."

    return agent_details,yaml_content

def extract_task_error_details(unique_extracted_files_dir:str):
    error_details = {}
    for root, _ , files in os.walk(unique_extracted_files_dir):
            for each_filename in files:
                file_path = os.path.join(root,each_filename)
                if "__MACOSX" in file_path:
                    continue  # Skips AppleDoube files
                elif  file_path.endswith(".txt") or file_path.endswith(".log"):
                  try:
                      with open(file_path, 'r', encoding='utf-8') as f:
                          lines=f.readlines()
                          task_name=task_version=task_author="Unknown"
                          for i,line in enumerate(lines): 
                            if "Task         :" in line:  
                                task_name=line.split("Task         :",1)[1].strip()
                            elif "Version      :" in line:
                                task_version=line.split("Version      :",1)[1].strip()
                            elif "Author       :" in line:
                                task_author=line.split("Author       :",1)[1].strip()

                            if "[error]" in line.lower():  # Check if the line contains the word error
                              before=lines[i-1] if i>0 else ""
                              after=lines[i+1] if i<len(lines)-1 else ""
                              relative_path = file_path.split(unique_extracted_files_dir,1)[1].lstrip(os.sep)
                              if relative_path not in error_details:
                                  error_details[relative_path]=[]
                                  error_details[relative_path].append(
                                      f" Task Name: {task_name}\n Task Version: {task_version}\n Task Author: {task_author}\n"
                                      f"{before.strip()} {line.strip()} {after.strip()}"
                                    )
                            #   error_details.append({"file":file_path,"error_line":line.strip(),"before":before,"after":after})
                  except UnicodeDecodeError as e:
                      logging.error(f"UnicodeDecodeError in reading file in extract_task_error_details {file_path}: {e}")
                      raise HTTPException(status_code=500, detail="Internal server error in extract_task_error_details")
                  except Exception as e:
                         logging.error(f"Unexpected error in reading file in extract_task_error_details {file_path}: {e}")
                         raise HTTPException(status_code=500, detail="Internal server error in extract_task_error_details") 
    return error_details

def _build_tasklog_index(unique_extracted_files_dir: str):
    files = []
    for root, _, fns in os.walk(unique_extracted_files_dir):
        for f in fns:
            if f.endswith((".txt", ".log")) and "__MACOSX" not in f:
                full = os.path.join(root, f)
                rel = full.split(unique_extracted_files_dir,1)[1].lstrip(os.sep).replace('\\','/')
                files.append(rel)
    _TASKLOG_INDEX[unique_extracted_files_dir] = {"files": files}


def _background_preprocess(redis_key: str, filename: str, unique_extracted_files_dir: str):
    status = _PREPROCESS_STATUS.setdefault(unique_extracted_files_dir, {"timeline_ready": False, "tasklog_index_ready": False, "error": None})
    try:
        # timeline precompute
        timeline = calculate_file_time_difference(unique_extracted_files_dir)
        _TIMELINE_CACHE[unique_extracted_files_dir] = timeline
        status["timeline_ready"] = True
    except Exception as e:  # noqa
        logging.error(f"Timeline precompute failed: {e}")
        status["error"] = f"timeline: {e}"
        return
    try:
        _build_tasklog_index(unique_extracted_files_dir)
        status["tasklog_index_ready"] = True
    except Exception as e:  # noqa
        logging.error(f"Tasklog index build failed: {e}")
        status["error"] = (status["error"] + f"; tasklog: {e}" if status["error"] else f"tasklog: {e}")


@router.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    """Always-lazy upload: only store & extract. No agent/error/YAML parsing here.
    Frontend will call on-demand endpoints below.
    """
    try:
        file_content = await file.read()
        unique_id = uuid.uuid4()
        unique_extracted_files_dir = f"extracted_files_{unique_id}"
        redis_key = store_file_in_redis(file_content,file.filename,unique_id)
        retrieve_and_extract_file_from_redis(redis_key,file.filename,unique_extracted_files_dir)
        schedule_cleanup(unique_extracted_files_dir,3)
        _PREPROCESS_STATUS[unique_extracted_files_dir] = {"timeline_ready": False, "tasklog_index_ready": False, "error": None}
        threading.Thread(target=_background_preprocess, args=(redis_key, file.filename, unique_extracted_files_dir), daemon=True).start()
        return {
            "redis_key": redis_key,
            "filename": file.filename,
            "unique_extracted_files_dir": unique_extracted_files_dir,
            "lazy": True,
            "preprocessing": True
        }
    except Exception as e:
        logging.error(f"Error in upload_file {e}")
        raise HTTPException(status_code=500,detail="Internal server error - in main upload function")


def _ensure_extracted(redis_key: str, filename: str, unique_extracted_files_dir: str):
    if not os.path.exists(unique_extracted_files_dir):
        retrieve_and_extract_file_from_redis(redis_key, filename, unique_extracted_files_dir)


@router.get("/agents")
async def get_agents(redis_key: str, filename: str, unique_extracted_files_dir: str):
    try:
        cache_key = unique_extracted_files_dir
        if cache_key in _AGENT_CACHE and cache_key in _YAML_CACHE:
            return {"agent_details": _AGENT_CACHE[cache_key], "yaml_details": _YAML_CACHE[cache_key]}
        _ensure_extracted(redis_key, filename, unique_extracted_files_dir)
        agent_details,yaml_content = extract_agent_yaml_details(unique_extracted_files_dir)
        _AGENT_CACHE[cache_key] = agent_details
        _YAML_CACHE[cache_key] = yaml_content
        return {"agent_details": agent_details, "yaml_details": yaml_content}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Error in get_agents {e}")
        raise HTTPException(status_code=500, detail="Internal server error in get_agents")


@router.get("/errors")
async def get_errors(redis_key: str, filename: str, unique_extracted_files_dir: str):
    try:
        cache_key = unique_extracted_files_dir
        if cache_key in _ERROR_CACHE:
            return {"error_details": _ERROR_CACHE[cache_key]}
        _ensure_extracted(redis_key, filename, unique_extracted_files_dir)
        error_details = extract_task_error_details(unique_extracted_files_dir)
        _ERROR_CACHE[cache_key] = error_details
        return {"error_details": error_details}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Error in get_errors {e}")
        raise HTTPException(status_code=500, detail="Internal server error in get_errors")


@router.get("/yaml")
async def get_yaml(redis_key: str, filename: str, unique_extracted_files_dir: str):
    try:
        cache_key = unique_extracted_files_dir
        if cache_key in _YAML_CACHE:
            return {"yaml_details": _YAML_CACHE[cache_key]}
        _ensure_extracted(redis_key, filename, unique_extracted_files_dir)
        agent_details, yaml_content = extract_agent_yaml_details(unique_extracted_files_dir)
        _YAML_CACHE[cache_key] = yaml_content
        return {"yaml_details": yaml_content}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Error in get_yaml {e}")
        raise HTTPException(status_code=500, detail="Internal server error in get_yaml")

@router.get("/status")
async def get_status(unique_extracted_files_dir: str):
    return _PREPROCESS_STATUS.get(unique_extracted_files_dir, {"timeline_ready": False, "tasklog_index_ready": False, "error": None})

@router.get("/tasklog-index")
async def get_tasklog_index(unique_extracted_files_dir: str):
    return _TASKLOG_INDEX.get(unique_extracted_files_dir, {"files": []})

@router.get("/timeline-cached")
async def get_timeline_cached(redis_key: str, filename: str, unique_extracted_files_dir: str):
    if unique_extracted_files_dir in _TIMELINE_CACHE:
        return _TIMELINE_CACHE[unique_extracted_files_dir]
    if not os.path.exists(unique_extracted_files_dir):
        retrieve_and_extract_file_from_redis(redis_key, filename, unique_extracted_files_dir)
    data = calculate_file_time_difference(unique_extracted_files_dir)
    _TIMELINE_CACHE[unique_extracted_files_dir] = data
    return data

@router.get("/agents-summary")
async def get_agents_summary(redis_key: str, filename: str, unique_extracted_files_dir: str):
    if not os.path.exists(unique_extracted_files_dir):
        retrieve_and_extract_file_from_redis(redis_key, filename, unique_extracted_files_dir)
    agent_files = 0
    yaml_found = False
    for root, _, files in os.walk(unique_extracted_files_dir):
        for f in files:
            p = os.path.join(root, f)
            if "__MACOSX" in p:
                continue
            if f.endswith((".yaml", ".yml")):
                yaml_found = True
            elif f.lower().endswith((".txt", ".log")) and "1_initialize" in p.lower():
                agent_files += 1
    return {"agent_initialize_files": agent_files, "yaml_present": yaml_found}
