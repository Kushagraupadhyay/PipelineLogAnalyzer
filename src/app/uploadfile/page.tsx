"use client";
import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { useDropzone } from 'react-dropzone';
import axios from 'axios'; // still used for direct AI call
import { apiClient } from '../../lib/api';
import { useUploadApiContext } from '../../context/UploadApiContext';
import Link from 'next/link';
import TopBar from '../../components/ui/TopBar';
import Tabs from '../../components/ui/Tabs';
import StatusBadge from '../../components/ui/StatusBadge';

interface ErrorDetails { [file: string]: string[]; }
interface AgentDetails { [file: string]: string[]; }

function UploadFile() {
  // (Removed debug backend URL overlay and logs)
  
  // Primary log (A) state
  const [activeTabA, setActiveTabA] = useState('agents');
  const [errorDetailsA, setErrorDetailsA] = useState<ErrorDetails | null>(null);
  const [agentDetailsA, setAgentDetailsA] = useState<AgentDetails | null>(null);
  const [yamlDetailsA, setYamlDetailsA] = useState<string | null>(null);
  const [loadingAgentsA, setLoadingAgentsA] = useState(false);
  const [loadingErrorsA, setLoadingErrorsA] = useState(false);
  const [loadingYamlA, setLoadingYamlA] = useState(false);
  const fetchedTabsA = useRef<{[k:string]:boolean}>({});
  const [aiResponsesA, setAiResponsesA] = useState<{ [key: string]: string } | null>({});
  const [uploadingA, setUploadingA] = useState(false);
  const [dragActiveA, setDragActiveA] = useState(false);

  // Secondary log (B) state (only used in compare mode)
  const [activeTabB, setActiveTabB] = useState('agents');
  const [errorDetailsB, setErrorDetailsB] = useState<ErrorDetails | null>(null);
  const [agentDetailsB, setAgentDetailsB] = useState<AgentDetails | null>(null);
  const [yamlDetailsB, setYamlDetailsB] = useState<string | null>(null);
  const [loadingAgentsB, setLoadingAgentsB] = useState(false);
  const [loadingErrorsB, setLoadingErrorsB] = useState(false);
  const [loadingYamlB, setLoadingYamlB] = useState(false);
  const fetchedTabsB = useRef<{[k:string]:boolean}>({});
  const [aiResponsesB, setAiResponsesB] = useState<{ [key: string]: string } | null>({});
  const [uploadingB, setUploadingB] = useState(false);
  const [dragActiveB, setDragActiveB] = useState(false);

  const { 
    redisKey, Filename, uniqueExtractedFilesDir,
    redisKeyB, FilenameB, uniqueExtractedFilesDirB,
    setRedisKey, setFilename, setUniqueExtractedFilesDir,
    setRedisKeyB, setFilenameB, setUniqueExtractedFilesDirB,
    mode, setMode, resetSecondary
  } = useUploadApiContext();
  // Defensive fallback in case mode is somehow undefined
  const effectiveMode: 'single' | 'compare' = (mode === 'compare' || mode === 'single') ? mode : 'single';
  if (mode !== effectiveMode) console.warn('Unexpected mode value, defaulting to single:', mode);

  // Cleanup secondary when switching back to single
  useEffect(() => {
    if (mode === 'single') {
      setErrorDetailsB(null);
      setAgentDetailsB(null);
      setYamlDetailsB(null);
      setAiResponsesB({});
      resetSecondary();
    }
  }, [mode, resetSecondary]);

  const onDropA = useCallback((acceptedFiles: File[]) => {
    setErrorDetailsA(null);
    setAgentDetailsA(null);
    setYamlDetailsA(null);
    setAiResponsesA({});
    fetchedTabsA.current = {};
    if (!acceptedFiles.length) return;
    const formData = new FormData();
    formData.append('file', acceptedFiles[0]);
    setUploadingA(true);
  // Let axios set the multipart boundary automatically
  apiClient().post('/api/upload', formData)
      .then(response => {
        const { redis_key, filename, unique_extracted_files_dir } = response.data;
        setRedisKey(redis_key);
        setFilename(filename);
        setUniqueExtractedFilesDir(unique_extracted_files_dir);
        setActiveTabA('agents');
      })
      .catch(err => console.error(err))
      .finally(() => setUploadingA(false));
  }, [setFilename, setRedisKey, setUniqueExtractedFilesDir]);

  const onDropB = useCallback((acceptedFiles: File[]) => {
    setErrorDetailsB(null);
    setAgentDetailsB(null);
    setYamlDetailsB(null);
    setAiResponsesB({});
    fetchedTabsB.current = {};
    if (!acceptedFiles.length) return;
    const formData = new FormData();
    formData.append('file', acceptedFiles[0]);
    setUploadingB(true);
  // Let axios set the multipart boundary automatically
  apiClient().post('/api/upload', formData)
      .then(response => {
        const { redis_key, filename, unique_extracted_files_dir } = response.data;
        setRedisKeyB(redis_key);
        setFilenameB(filename);
        setUniqueExtractedFilesDirB(unique_extracted_files_dir);
        setActiveTabB('agents');
      })
      .catch(err => console.error(err))
      .finally(() => setUploadingB(false));
  }, [setFilenameB, setRedisKeyB, setUniqueExtractedFilesDirB]);

  // Lazy fetch helpers (A)
  const fetchAgentsA = useCallback(async () => {
    if (!redisKey || !Filename || !uniqueExtractedFilesDir || fetchedTabsA.current['agents']) return;
    setLoadingAgentsA(true);
    try {
  const r = await apiClient().get('/api/agents', { params: { redis_key: redisKey, filename: Filename, unique_extracted_files_dir: uniqueExtractedFilesDir } });
      setAgentDetailsA(r.data.agent_details || {});
      setYamlDetailsA(prev => prev || r.data.yaml_details || null); // yaml may come along
      fetchedTabsA.current['agents'] = true;
    } catch(e){ console.error(e); }
    finally { setLoadingAgentsA(false); }
  }, [redisKey, Filename, uniqueExtractedFilesDir]);

  const fetchErrorsA = useCallback(async () => {
    if (!redisKey || !Filename || !uniqueExtractedFilesDir || fetchedTabsA.current['errors']) return;
    setLoadingErrorsA(true);
    try {
  const r = await apiClient().get('/api/errors', { params: { redis_key: redisKey, filename: Filename, unique_extracted_files_dir: uniqueExtractedFilesDir } });
      setErrorDetailsA(r.data.error_details || {});
      fetchedTabsA.current['errors'] = true;
    } catch(e){ console.error(e); }
    finally { setLoadingErrorsA(false); }
  }, [redisKey, Filename, uniqueExtractedFilesDir]);

  const fetchYamlA = useCallback(async () => {
    if (!redisKey || !Filename || !uniqueExtractedFilesDir || fetchedTabsA.current['yaml']) return;
    setLoadingYamlA(true);
    try {
  const r = await apiClient().get('/api/yaml', { params: { redis_key: redisKey, filename: Filename, unique_extracted_files_dir: uniqueExtractedFilesDir } });
      setYamlDetailsA(r.data.yaml_details || null);
      fetchedTabsA.current['yaml'] = true;
    } catch(e){ console.error(e); }
    finally { setLoadingYamlA(false); }
  }, [redisKey, Filename, uniqueExtractedFilesDir]);

  // Lazy fetch helpers (B)
  const fetchAgentsB = useCallback(async () => {
    if (!redisKeyB || !FilenameB || !uniqueExtractedFilesDirB || fetchedTabsB.current['agents']) return;
    setLoadingAgentsB(true);
    try {
  const r = await apiClient().get('/api/agents', { params: { redis_key: redisKeyB, filename: FilenameB, unique_extracted_files_dir: uniqueExtractedFilesDirB } });
      setAgentDetailsB(r.data.agent_details || {});
      setYamlDetailsB(prev => prev || r.data.yaml_details || null);
      fetchedTabsB.current['agents'] = true;
    } catch(e){ console.error(e); }
    finally { setLoadingAgentsB(false); }
  }, [redisKeyB, FilenameB, uniqueExtractedFilesDirB]);

  const fetchErrorsB = useCallback(async () => {
    if (!redisKeyB || !FilenameB || !uniqueExtractedFilesDirB || fetchedTabsB.current['errors']) return;
    setLoadingErrorsB(true);
    try {
  const r = await apiClient().get('/api/errors', { params: { redis_key: redisKeyB, filename: FilenameB, unique_extracted_files_dir: uniqueExtractedFilesDirB } });
      setErrorDetailsB(r.data.error_details || {});
      fetchedTabsB.current['errors'] = true;
    } catch(e){ console.error(e); }
    finally { setLoadingErrorsB(false); }
  }, [redisKeyB, FilenameB, uniqueExtractedFilesDirB]);

  const fetchYamlB = useCallback(async () => {
    if (!redisKeyB || !FilenameB || !uniqueExtractedFilesDirB || fetchedTabsB.current['yaml']) return;
    setLoadingYamlB(true);
    try {
  const r = await apiClient().get('/api/yaml', { params: { redis_key: redisKeyB, filename: FilenameB, unique_extracted_files_dir: uniqueExtractedFilesDirB } });
      setYamlDetailsB(r.data.yaml_details || null);
      fetchedTabsB.current['yaml'] = true;
    } catch(e){ console.error(e); }
    finally { setLoadingYamlB(false); }
  }, [redisKeyB, FilenameB, uniqueExtractedFilesDirB]);

  // Trigger initial agents fetch when tab opens after upload
  useEffect(() => { if (activeTabA === 'agents') fetchAgentsA(); else if (activeTabA==='errors') fetchErrorsA(); else if (activeTabA==='yaml') fetchYamlA(); }, [activeTabA, fetchAgentsA, fetchErrorsA, fetchYamlA]);
  useEffect(() => { if (activeTabB === 'agents') fetchAgentsB(); else if (activeTabB==='errors') fetchErrorsB(); else if (activeTabB==='yaml') fetchYamlB(); }, [activeTabB, fetchAgentsB, fetchErrorsB, fetchYamlB]);

  const { getRootProps: getRootPropsA, getInputProps: getInputPropsA } = useDropzone({
    onDrop: onDropA,
    accept: { 'application/zip': ['.zip'] },
    multiple: false,
    onDragEnter: () => setDragActiveA(true),
    onDragLeave: () => setDragActiveA(false),
  });

  const { getRootProps: getRootPropsB, getInputProps: getInputPropsB } = useDropzone({
    onDrop: onDropB,
    accept: { 'application/zip': ['.zip'] },
    multiple: false,
    onDragEnter: () => setDragActiveB(true),
    onDragLeave: () => setDragActiveB(false),
  });

  const generateAIResponse = async (errorLine: string, file: string, detailIndex: number, panel: 'A' | 'B') => {
    try {
      const response = await axios.post('/api/airesponse', { errorlinekey: errorLine });
      const responseText = response.data.result || '';
      if (panel === 'A') {
        setAiResponsesA(prev => ({ ...prev, [`${file}-${detailIndex}`]: responseText }));
      } else {
        setAiResponsesB(prev => ({ ...prev, [`${file}-${detailIndex}`]: responseText }));
      }
    } catch (err) {
      console.error('AI Response Error:', err);
    }
  };
  const tabsA = [
    { key: 'agents', label: 'Agents', count: agentDetailsA ? Object.keys(agentDetailsA).length : (loadingAgentsA ? -1 : 0) },
    { key: 'errors', label: 'Errors', count: errorDetailsA ? Object.keys(errorDetailsA).length : (loadingErrorsA ? -1 : 0) },
    { key: 'yaml', label: 'YAML', count: yamlDetailsA ? 1 : (loadingYamlA ? -1 : 0) },
  ];
  const tabsB = [
    { key: 'agents', label: 'Agents', count: agentDetailsB ? Object.keys(agentDetailsB).length : (loadingAgentsB ? -1 : 0) },
    { key: 'errors', label: 'Errors', count: errorDetailsB ? Object.keys(errorDetailsB).length : (loadingErrorsB ? -1 : 0) },
    { key: 'yaml', label: 'YAML', count: yamlDetailsB ? 1 : (loadingYamlB ? -1 : 0) },
  ];

  const memoAgentBlocksA = useMemo(()=>{
    if(!agentDetailsA) return null;
    return Object.keys(agentDetailsA).map((file,i)=>(
      <div key={file+"A"} className="space-y-2">
        <h3 className="text-sm font-semibold text-indigo-600 dark:text-indigo-300 break-all">{file}</h3>
        {agentDetailsA[file].map((d,di)=>(
          <pre key={di} className="whitespace-pre-wrap text-xs leading-relaxed bg-slate-900/90 text-slate-100 p-3 rounded-md ring-1 ring-slate-700/50 overflow-auto">{d}</pre>
        ))}
      </div>
    ));
  },[agentDetailsA]);
  const memoErrorBlocksA = useMemo(()=>{
    if(!errorDetailsA) return null;
    return Object.keys(errorDetailsA).map((file)=>{
      const arr = errorDetailsA[file];
      return (
        <div key={file+"EA"} className="space-y-2">
          <h3 className="text-sm font-semibold text-rose-600 dark:text-rose-300 break-all">{file}</h3>
          {arr.map((detail,di)=>(
            <div key={di} className="space-y-2">
              <pre className="whitespace-pre-wrap text-xs leading-relaxed bg-rose-950/80 text-rose-100 p-3 rounded-md ring-1 ring-rose-800/60 overflow-auto">{detail}</pre>
              <button onClick={() => generateAIResponse(detail, file, di, 'A')} className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-indigo-500 to-sky-500 text-white text-xs font-medium px-3 py-1.5 shadow hover:from-indigo-600 hover:to-sky-600 focus:outline-none focus:ring-2 focus:ring-indigo-500">Analyze w/ AI</button>
              {aiResponsesA && aiResponsesA[`${file}-${di}`] && (
                <pre className="whitespace-pre-wrap text-xs leading-relaxed bg-sky-950/70 text-sky-100 p-3 rounded-md ring-1 ring-sky-800/50 overflow-auto">{aiResponsesA[`${file}-${di}`]}</pre>
              )}
            </div>
          ))}
        </div>
      );
    });
  },[errorDetailsA, aiResponsesA]);
  const memoAgentBlocksB = useMemo(()=>{
    if(!agentDetailsB) return null;
    return Object.keys(agentDetailsB).map((file,i)=>(
      <div key={file+"B"} className="space-y-2">
        <h3 className="text-sm font-semibold text-indigo-600 dark:text-indigo-300 break-all">{file}</h3>
        {agentDetailsB[file].map((d,di)=>(
          <pre key={di} className="whitespace-pre-wrap text-[11px] leading-relaxed bg-slate-900/90 text-slate-100 p-2.5 rounded-md ring-1 ring-slate-700/50 overflow-auto">{d}</pre>
        ))}
      </div>
    ));
  },[agentDetailsB]);
  const memoErrorBlocksB = useMemo(()=>{
    if(!errorDetailsB) return null;
    return Object.keys(errorDetailsB).map((file)=>{
      const arr = errorDetailsB[file];
      return (
        <div key={file+"EB"} className="space-y-2">
          <h3 className="text-sm font-semibold text-rose-600 dark:text-rose-300 break-all">{file}</h3>
          {arr.map((detail,di)=>(
            <div key={di} className="space-y-2">
              <pre className="whitespace-pre-wrap text-[11px] leading-relaxed bg-rose-950/80 text-rose-100 p-2.5 rounded-md ring-1 ring-rose-800/60 overflow-auto">{detail}</pre>
              <button onClick={() => generateAIResponse(detail, file, di, 'B')} className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-indigo-500 to-sky-500 text-white text-[11px] font-medium px-2.5 py-1 shadow hover:from-indigo-600 hover:to-sky-600 focus:outline-none focus:ring-2 focus:ring-indigo-500">AI</button>
              {aiResponsesB && aiResponsesB[`${file}-${di}`] && (
                <pre className="whitespace-pre-wrap text-[11px] leading-relaxed bg-sky-950/70 text-sky-100 p-2.5 rounded-md ring-1 ring-sky-800/50 overflow-auto">{aiResponsesB[`${file}-${di}`]}</pre>
              )}
            </div>
          ))}
        </div>
      );
    });
  },[errorDetailsB, aiResponsesB]);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 text-slate-800 dark:text-slate-200">
      <TopBar />
      <main className="flex flex-col flex-grow mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pt-20 pb-12 space-y-8">
        <section className="space-y-4">
          {/* Mode Toggle */}
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">Mode:</span>
            <div className="inline-flex rounded-md overflow-hidden border border-slate-300 dark:border-slate-600 shadow-sm">
              <button
                onClick={() => { console.log('Switching mode -> single'); setMode('single'); }}
                className={`px-3 py-1.5 text-xs font-medium transition ${mode === 'single' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
              >Single</button>
              <button
                onClick={() => { console.log('Switching mode -> compare'); setMode('compare'); }}
                className={`px-3 py-1.5 text-xs font-medium transition ${mode === 'compare' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'}`}
              >Compare</button>
            </div>
          </div>

          {effectiveMode === 'single' && (
            <div {...getRootPropsA()} className={`relative group rounded-xl border-2 border-dashed px-8 py-14 transition shadow-sm overflow-hidden ${dragActiveA ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/20' : 'border-slate-300 dark:border-slate-600 bg-white/70 dark:bg-slate-800/70 hover:border-indigo-400'} cursor-pointer`}>
              <input {...getInputPropsA()} />
              <div className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-indigo-500/0 via-sky-500/0 to-emerald-500/0 group-hover:via-sky-500/5 group-hover:to-emerald-500/10" />
              <div className="flex flex-col items-center text-center gap-4">
                <div className="h-16 w-16 rounded-full bg-gradient-to-br from-indigo-500 to-sky-500 flex items-center justify-center text-white font-semibold shadow-lg">ZIP</div>
                <p className="text-sm font-medium">Drag & drop pipeline log ZIP, or click to browse</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Max ~100MB. Azure DevOps debug log export.</p>
                {uploadingA && <p className="text-indigo-600 dark:text-indigo-400 animate-pulse">Uploading & parsing...</p>}
              </div>
            </div>
          )}

          {effectiveMode === 'compare' && (
            <div className="grid gap-6 md:grid-cols-2">
              {/* Dropzone A */}
              <div {...getRootPropsA()} className={`relative group rounded-xl border-2 border-dashed px-6 py-10 transition shadow-sm overflow-hidden ${dragActiveA ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/20' : 'border-slate-300 dark:border-slate-600 bg-white/70 dark:bg-slate-800/70 hover:border-indigo-400'} cursor-pointer`}>
                <input {...getInputPropsA()} />
                <div className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-indigo-500/0 via-sky-500/0 to-emerald-500/0 group-hover:via-sky-500/5 group-hover:to-emerald-500/10" />
                <div className="flex flex-col items-center text-center gap-3">
                  <div className="text-[10px] font-semibold tracking-wide text-indigo-500 dark:text-indigo-400 uppercase">Log A</div>
                  <div className="h-14 w-14 rounded-full bg-gradient-to-br from-indigo-500 to-sky-500 flex items-center justify-center text-white font-semibold shadow-lg">ZIP</div>
                  <p className="text-xs font-medium">Drop or click to select</p>
                  {uploadingA && <p className="text-[11px] text-indigo-600 dark:text-indigo-400 animate-pulse">Uploading...</p>}
                </div>
              </div>
              {/* Dropzone B */}
              <div {...getRootPropsB()} className={`relative group rounded-xl border-2 border-dashed px-6 py-10 transition shadow-sm overflow-hidden ${dragActiveB ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/20' : 'border-slate-300 dark:border-slate-600 bg-white/70 dark:bg-slate-800/70 hover:border-indigo-400'} cursor-pointer`}>
                <input {...getInputPropsB()} />
                <div className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-indigo-500/0 via-sky-500/0 to-emerald-500/0 group-hover:via-sky-500/5 group-hover:to-emerald-500/10" />
                <div className="flex flex-col items-center text-center gap-3">
                  <div className="text-[10px] font-semibold tracking-wide text-indigo-500 dark:text-indigo-400 uppercase">Log B</div>
                  <div className="h-14 w-14 rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center text-white font-semibold shadow-lg">ZIP</div>
                  <p className="text-xs font-medium">Drop or click to select</p>
                  {uploadingB && <p className="text-[11px] text-emerald-600 dark:text-emerald-400 animate-pulse">Uploading...</p>}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Results Section */}
  {effectiveMode === 'single' && uniqueExtractedFilesDir && (
          <section className="space-y-4">
            <Tabs tabs={tabsA} initial={activeTabA} onChange={setActiveTabA} />
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 shadow-sm p-4 max-h-[60vh] overflow-auto backdrop-blur">
              {activeTabA === 'agents' && (
                loadingAgentsA && !agentDetailsA ? <p className="text-xs text-slate-500 animate-pulse">Loading agents...</p> :
                agentDetailsA && (
                <div className="space-y-6">{memoAgentBlocksA}</div>
                )
              )}
              {activeTabA === 'errors' && (
                loadingErrorsA && !errorDetailsA ? <p className="text-xs text-slate-500 animate-pulse">Loading errors...</p> :
                errorDetailsA && (
                <div className="space-y-6">{memoErrorBlocksA}</div>
                )
              )}
              {activeTabA === 'yaml' && (
                loadingYamlA && !yamlDetailsA ? <p className="text-xs text-slate-500 animate-pulse">Loading yaml...</p> :
                yamlDetailsA && (
                  <div>
                    <h3 className="text-sm font-semibold text-sky-600 dark:text-sky-300 mb-2">Pipeline YAML</h3>
                    <pre className="whitespace-pre-wrap text-xs leading-relaxed bg-slate-900/90 text-slate-100 p-3 rounded-md ring-1 ring-slate-700/50 overflow-auto">{yamlDetailsA}</pre>
                  </div>
                )
              )}
            </div>
          </section>
        )}

  {effectiveMode === 'compare' && (uniqueExtractedFilesDir || uniqueExtractedFilesDirB) && (
          <section className="grid gap-8 md:grid-cols-2">
            {/* Panel A */}
            <div className="space-y-3">
              <div className="text-xs font-semibold tracking-wide text-indigo-500/90 dark:text-indigo-400 uppercase">Log A</div>
              <Tabs tabs={tabsA} initial={activeTabA} onChange={setActiveTabA} />
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 shadow-sm p-3 max-h-[55vh] overflow-auto backdrop-blur">
                {activeTabA === 'agents' && (
                  loadingAgentsA && !agentDetailsA ? <p className="text-[11px] text-slate-500 animate-pulse">Loading agents...</p> :
                  agentDetailsA && (
                  <div className="space-y-6">
                    {Object.keys(agentDetailsA).map((file, i) => (
                      <div key={i} className="space-y-2">
                        <h3 className="text-sm font-semibold text-indigo-600 dark:text-indigo-300 break-all">{file}</h3>
                        {agentDetailsA[file].map((detail, di) => (
                          <pre key={di} className="whitespace-pre-wrap text-[11px] leading-relaxed bg-slate-900/90 text-slate-100 p-2.5 rounded-md ring-1 ring-slate-700/50 overflow-auto">{detail}</pre>
                        ))}
                      </div>
                    ))}
                  </div>
                  )
                )}
                {activeTabA === 'errors' && (
                  loadingErrorsA && !errorDetailsA ? <p className="text-[11px] text-slate-500 animate-pulse">Loading errors...</p> :
                  errorDetailsA && (
                  <div className="space-y-6">
                    {Object.keys(errorDetailsA).map((file, i) => (
                      <div key={i} className="space-y-2">
                        <h3 className="text-sm font-semibold text-rose-600 dark:text-rose-300 break-all">{file}</h3>
                        {errorDetailsA[file].map((detail, di) => (
                          <div key={di} className="space-y-2">
                            <pre className="whitespace-pre-wrap text-[11px] leading-relaxed bg-rose-950/80 text-rose-100 p-2.5 rounded-md ring-1 ring-rose-800/60 overflow-auto">{detail}</pre>
                            <button onClick={() => generateAIResponse(detail, file, di, 'A')} className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-indigo-500 to-sky-500 text-white text-[11px] font-medium px-2.5 py-1 shadow hover:from-indigo-600 hover:to-sky-600 focus:outline-none focus:ring-2 focus:ring-indigo-500">AI</button>
                            {aiResponsesA && aiResponsesA[`${file}-${di}`] && (
                              <pre className="whitespace-pre-wrap text-[11px] leading-relaxed bg-sky-950/70 text-sky-100 p-2.5 rounded-md ring-1 ring-sky-800/50 overflow-auto">{aiResponsesA[`${file}-${di}`]}</pre>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                  )
                )}
                {activeTabA === 'yaml' && (
                  loadingYamlA && !yamlDetailsA ? <p className="text-[11px] text-slate-500 animate-pulse">Loading yaml...</p> :
                  yamlDetailsA && (
                    <div>
                      <h3 className="text-sm font-semibold text-sky-600 dark:text-sky-300 mb-2">Pipeline YAML</h3>
                      <pre className="whitespace-pre-wrap text-[11px] leading-relaxed bg-slate-900/90 text-slate-100 p-2.5 rounded-md ring-1 ring-slate-700/50 overflow-auto">{yamlDetailsA}</pre>
                    </div>
                  )
                )}
              </div>
            </div>
            {/* Panel B */}
            <div className="space-y-3">
              <div className="text-xs font-semibold tracking-wide text-emerald-600/90 dark:text-emerald-400 uppercase">Log B</div>
              <Tabs tabs={tabsB} initial={activeTabB} onChange={setActiveTabB} />
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 shadow-sm p-3 max-h-[55vh] overflow-auto backdrop-blur">
                {activeTabB === 'agents' && (
                  loadingAgentsB && !agentDetailsB ? <p className="text-[11px] text-slate-500 animate-pulse">Loading agents...</p> :
                  agentDetailsB && (
                  <div className="space-y-6">{memoAgentBlocksB}</div>
                  )
                )}
                {activeTabB === 'errors' && (
                  loadingErrorsB && !errorDetailsB ? <p className="text-[11px] text-slate-500 animate-pulse">Loading errors...</p> :
                  errorDetailsB && (
                    <div className="space-y-6">{memoErrorBlocksB}</div>
                  )
                )}
                {activeTabB === 'yaml' && (
                  loadingYamlB && !yamlDetailsB ? <p className="text-[11px] text-slate-500 animate-pulse">Loading yaml...</p> :
                    yamlDetailsB && (
                      <div>
                        <h3 className="text-sm font-semibold text-sky-600 dark:text-sky-300 mb-2">Pipeline YAML</h3>
                        <pre className="whitespace-pre-wrap text-[11px] leading-relaxed bg-slate-900/90 text-slate-100 p-2.5 rounded-md ring-1 ring-slate-700/50 overflow-auto">{yamlDetailsB}</pre>
                      </div>
                    )
                )}
                  {/* End Panel B content */}
              </div>
            </div>
          </section>
        )}

        {effectiveMode === 'single' && uniqueExtractedFilesDir && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-700">
            <div className="flex flex-wrap gap-2">
              <Link href="/timeline" className="inline-flex items-center gap-1 rounded-md bg-indigo-600 text-white text-sm font-medium px-4 py-2 shadow hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500">View Timeline</Link>
              <Link href="/tasklogs" className="inline-flex items-center gap-1 rounded-md bg-slate-700 text-white text-sm font-medium px-4 py-2 shadow hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 dark:bg-slate-600 dark:hover:bg-slate-500">View Task Logs</Link>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Parsed: {agentDetailsA ? Object.keys(agentDetailsA).length : 0} agent files · {errorDetailsA ? Object.keys(errorDetailsA).length : 0} error files</div>
          </div>
        )}
        {effectiveMode === 'compare' && (uniqueExtractedFilesDir || uniqueExtractedFilesDirB) && (
          <div className="flex flex-col gap-4 pt-4 border-t border-slate-200 dark:border-slate-700">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">A:</span> {agentDetailsA ? Object.keys(agentDetailsA).length : 0} agent · {errorDetailsA ? Object.keys(errorDetailsA).length : 0} error files
              <span className="font-semibold text-emerald-600 dark:text-emerald-400 ml-4">B:</span> {agentDetailsB ? Object.keys(agentDetailsB).length : 0} agent · {errorDetailsB ? Object.keys(errorDetailsB).length : 0} error files
            </div>
            <div className="flex flex-wrap gap-3 items-center">
              {/* Timeline Links */}
              <Link href="/timeline?log=A" className="inline-flex items-center gap-1 rounded-md bg-indigo-600 text-white text-xs font-medium px-3 py-2 shadow hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500">Timeline A</Link>
              <button disabled={!uniqueExtractedFilesDirB} className={`inline-flex items-center gap-1 rounded-md text-xs font-medium px-3 py-2 shadow focus:outline-none focus:ring-2 focus:ring-emerald-500 ${ (uniqueExtractedFilesDirB) ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'bg-slate-300 dark:bg-slate-700 text-slate-500 cursor-not-allowed' }`}>
                <Link href={(uniqueExtractedFilesDirB) ? '/timeline?log=B' : '#'} className={(uniqueExtractedFilesDirB)? '' : 'pointer-events-none'}>Timeline B</Link>
              </button>
              <button disabled={!uniqueExtractedFilesDir && !uniqueExtractedFilesDirB} className={`inline-flex items-center gap-1 rounded-md text-xs font-medium px-3 py-2 shadow focus:outline-none focus:ring-2 focus:ring-indigo-500 ${ ((uniqueExtractedFilesDir) || (uniqueExtractedFilesDirB)) ? 'bg-gradient-to-r from-indigo-600 to-emerald-600 text-white hover:from-indigo-700 hover:to-emerald-700' : 'bg-slate-300 dark:bg-slate-700 text-slate-500 cursor-not-allowed' }`}>
                <Link href={((uniqueExtractedFilesDir) || (uniqueExtractedFilesDirB)) ? '/timeline?log=Both' : '#'} className={((uniqueExtractedFilesDir) || (uniqueExtractedFilesDirB))? '' : 'pointer-events-none'}>Timeline Both</Link>
              </button>
              <span className="mx-2 text-slate-400">|</span>
              {/* Task Log Links */}
              <Link href="/tasklogs?log=A" className="inline-flex items-center gap-1 rounded-md bg-slate-700 text-white text-xs font-medium px-3 py-2 shadow hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 dark:bg-slate-600 dark:hover:bg-slate-500">Tasks A</Link>
              <button disabled={!uniqueExtractedFilesDirB} className={`inline-flex items-center gap-1 rounded-md text-xs font-medium px-3 py-2 shadow focus:outline-none focus:ring-2 focus:ring-slate-500 ${ (uniqueExtractedFilesDirB) ? 'bg-slate-700 text-white hover:bg-slate-800 dark:bg-slate-600 dark:hover:bg-slate-500' : 'bg-slate-300 dark:bg-slate-700 text-slate-500 cursor-not-allowed' }`}>
                <Link href={(uniqueExtractedFilesDirB) ? '/tasklogs?log=B' : '#'} className={(uniqueExtractedFilesDirB)? '' : 'pointer-events-none'}>Tasks B</Link>
              </button>
              <button disabled={!uniqueExtractedFilesDir && !uniqueExtractedFilesDirB} className={`inline-flex items-center gap-1 rounded-md text-xs font-medium px-3 py-2 shadow focus:outline-none focus:ring-2 focus:ring-slate-500 ${ ((uniqueExtractedFilesDir) || (uniqueExtractedFilesDirB)) ? 'bg-gradient-to-r from-slate-700 to-slate-500 text-white hover:from-slate-800 hover:to-slate-600 dark:from-slate-600 dark:to-slate-500' : 'bg-slate-300 dark:bg-slate-700 text-slate-500 cursor-not-allowed' }`}>
                <Link href={((uniqueExtractedFilesDir) || (uniqueExtractedFilesDirB)) ? '/tasklogs?log=Both' : '#'} className={((uniqueExtractedFilesDir) || (uniqueExtractedFilesDirB))? '' : 'pointer-events-none'}>Tasks Both</Link>
              </button>
            </div>
          </div>
        )}
      </main>
      <footer className="mt-auto py-4 text-center text-xs text-slate-500 dark:text-slate-500">
        © {new Date().getFullYear()} Pipeline Log Analyzer
      </footer>
      
    </div>
  );
}

export default UploadFile;