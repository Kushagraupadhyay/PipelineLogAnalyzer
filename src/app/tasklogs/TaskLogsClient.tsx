"use client";
import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { apiClient } from '../../lib/api';
import { useSearchParams } from 'next/navigation';
import TopBar from '../../components/ui/TopBar';
import { useUploadApiContext } from '../../context/UploadApiContext';
import { useTaskLogs } from '../../hooks/useTaskLogs';
import Link from 'next/link';

interface TaskRecord { task_path: string; file_name: string; stage: string; status: string; start: string|null; end: string|null; duration_seconds: number|null; }

export default function TaskLogsClient(){
  const { redisKey, Filename, uniqueExtractedFilesDir, redisKeyB, FilenameB, uniqueExtractedFilesDirB, mode } = useUploadApiContext();
  const searchParams = useSearchParams();
  const initialLog = (searchParams?.get('log') || 'A').toUpperCase();
  const [activeLog, setActiveLog] = useState<'A'|'B'|'Both'>(initialLog === 'B' ? 'B' : initialLog === 'BOTH' ? 'Both' : 'A');
  useEffect(()=>{ if(mode==='single' && activeLog!=='A') setActiveLog('A'); }, [mode, activeLog]);

  const [tasksA,setTasksA] = useState<TaskRecord[]>([]);
  const [tasksB,setTasksB] = useState<TaskRecord[]>([]);
  const [loadingA,setLoadingA] = useState(false);
  const [loadingB,setLoadingB] = useState(false);
  const [stageFilter,setStageFilter] = useState<string>('');
  const [onlyFailed,setOnlyFailed] = useState(false);
  const [query,setQuery] = useState('');
  const [expanded,setExpanded] = useState<Record<string, boolean>>({});

  const { fetchLog, getLog } = useTaskLogs(uniqueExtractedFilesDir, uniqueExtractedFilesDirB);

  const fetchTasks = useCallback((which:'A'|'B') => {
    if(which==='A'){
      if(redisKey && Filename && uniqueExtractedFilesDir){
        setLoadingA(true);
  apiClient().get('/api/timeline', { params:{ redis_key: redisKey, filename: Filename, unique_extracted_files_dir: uniqueExtractedFilesDir }})
          .then(r=> setTasksA(r.data.tasks || []))
          .finally(()=> setLoadingA(false));
      } else {
        setTasksA([]);
      }
    } else {
      if(mode==='compare' && redisKeyB && FilenameB && uniqueExtractedFilesDirB){
        setLoadingB(true);
  apiClient().get('/api/timeline', { params:{ redis_key: redisKeyB, filename: FilenameB, uniqueExtractedFiles_dir: uniqueExtractedFilesDirB }})
          .then(r=> setTasksB(r.data.tasks || []))
          .finally(()=> setLoadingB(false));
      } else {
        setTasksB([]);
      }
    }
  }, [redisKey, Filename, uniqueExtractedFilesDir, mode, redisKeyB, FilenameB, uniqueExtractedFilesDirB]);
  useEffect(()=>{ fetchTasks('A'); }, [fetchTasks]);
  useEffect(()=>{ if(mode==='compare'){ fetchTasks('B'); } }, [mode, fetchTasks]);

  const stagesAll = useMemo(()=>{
    const set = new Set<string>();
    tasksA.forEach(t=> set.add(t.stage||''));
    tasksB.forEach(t=> set.add(t.stage||''));
    return Array.from(set).sort();
  }, [tasksA, tasksB]);

  const normalize = (s:string)=> s.toLowerCase();
  const filtered = (records:TaskRecord[]) => records.filter(t => {
    if(stageFilter && (t.stage||'') !== stageFilter) return false;
    if(onlyFailed && t.status !== 'Failed') return false;
    if(query && !normalize(t.task_path).includes(normalize(query))) return false;
    return true;
  });
  const rowsA = filtered(tasksA);
  const rowsB = filtered(tasksB);

  const toggleExpand = (id:string, side?:'A'|'B') => {
    const composite = side? `${id}::${side}` : id;
    setExpanded(e => ({ ...e, [composite]: !e[composite] }));
    if(!expanded[composite]){
      if(side==='A' && uniqueExtractedFilesDir){ fetchLog('A', id); }
      if(side==='B' && uniqueExtractedFilesDirB){ fetchLog('B', id); }
      if(!side){
        if(activeLog==='A' && uniqueExtractedFilesDir) fetchLog('A', id);
        if(activeLog==='B' && uniqueExtractedFilesDirB) fetchLog('B', id);
      }
    }
  };

  const renderLogContent = (log:'A'|'B', task_path:string) => {
    const entry = getLog(log, task_path);
    if(!entry) return <div className='text-xs text-slate-500'>Loading…</div>;
    if(entry.loading) return <div className='text-xs text-slate-500 animate-pulse'>Fetching log…</div>;
    if(entry.error) return <div className='text-xs text-rose-500'>Error: {entry.error}</div>;
    return (
      <div className='space-y-2'>
        <pre className='whitespace-pre-wrap text-[11px] leading-relaxed bg-slate-900/90 text-slate-100 p-3 rounded-md ring-1 ring-slate-700/50 max-h-96 overflow-auto'>{entry.content}</pre>
        {entry.truncated && <button onClick={()=> fetchLog(log, task_path, { full:true })} className='text-[11px] px-2 py-1 rounded bg-indigo-600 text-white hover:bg-indigo-700'>Load full</button>}
      </div>
    );
  };

  return (
    <div className='min-h-screen flex flex-col bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 text-slate-800 dark:text-slate-200'>
      <TopBar />
      <main className='flex flex-col flex-grow mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pt-20 pb-12 space-y-6'>
        <div className='flex flex-wrap gap-4 items-end'>
          <div className='space-y-1'>
            <label className='block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400'>Search</label>
            <input value={query} onChange={e=>setQuery(e.target.value)} placeholder='task path…' className='text-sm px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white/80 dark:bg-slate-800/70 focus:outline-none focus:ring-2 focus:ring-indigo-500'/>
          </div>
          <div className='space-y-1'>
            <label className='block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400'>Stage</label>
            <select value={stageFilter} onChange={e=>setStageFilter(e.target.value)} className='text-sm px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white/80 dark:bg-slate-800/70 focus:outline-none focus:ring-2 focus:ring-indigo-500'>
              <option value=''>All</option>
              {stagesAll.map(s=> <option key={s||'root'} value={s}>{s||'root'}</option>)}
            </select>
          </div>
            <div className='space-y-1 flex items-center gap-2 mt-5'>
              <input id='failed' type='checkbox' checked={onlyFailed} onChange={e=>setOnlyFailed(e.target.checked)} />
              <label htmlFor='failed' className='text-xs'>Only Failed</label>
            </div>
            {mode==='compare' && (
              <div className='inline-flex rounded-md overflow-hidden border border-slate-300 dark:border-slate-600 shadow-sm ml-auto'>
                <button onClick={()=>setActiveLog('A')} className={`px-3 py-1 text-xs font-medium ${activeLog==='A'?'bg-indigo-600 text-white':'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>Log A</button>
                <button onClick={()=>setActiveLog('B')} className={`px-3 py-1 text-xs font-medium ${activeLog==='B'?'bg-indigo-600 text-white':'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>Log B</button>
                <button onClick={()=>setActiveLog('Both')} className={`px-3 py-1 text-xs font-medium ${activeLog==='Both'?'bg-indigo-600 text-white':'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>Both</button>
              </div>
            )}
            <Link href='/uploadfile' className='text-xs ml-auto md:ml-0 px-3 py-1 rounded bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600'>Back</Link>
        </div>

        {activeLog!=='Both' && (
          <div className='rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 shadow-sm overflow-hidden'>
            <table className='w-full text-xs'>
              <thead className='bg-slate-100/70 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300'>
                <tr>
                  <th className='text-left px-3 py-2 font-semibold'>Status</th>
                  <th className='text-left px-3 py-2 font-semibold'>Task Path</th>
                  <th className='text-left px-3 py-2 font-semibold'>Stage</th>
                  <th className='text-left px-3 py-2 font-semibold'>Duration(s)</th>
                  <th className='text-left px-3 py-2 font-semibold'>Start</th>
                  <th className='text-left px-3 py-2 font-semibold'>End</th>
                  <th className='px-3 py-2'></th>
                </tr>
              </thead>
              <tbody>
                {(activeLog==='A'? rowsA : rowsB).map(t=> {
                  const id = t.task_path;
                  const open = expanded[id];
                  const logSide = activeLog==='A'?'A':'B';
                  return (
                    <React.Fragment key={id}>
                      <tr className='border-t border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/40'>
                        <td className='px-3 py-1.5'><span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${t.status==='Failed'?'bg-rose-600 text-white': t.status==='Skipped'?'bg-slate-500 text-white':'bg-emerald-600 text-white'}`}>{t.status}</span></td>
                        <td className='px-3 py-1.5 break-all font-mono'>{t.task_path}</td>
                        <td className='px-3 py-1.5'>{t.stage || 'root'}</td>
                        <td className='px-3 py-1.5'>{t.duration_seconds?.toFixed(2) ?? '-'}</td>
                        <td className='px-3 py-1.5'>{t.start?.split('T')[1]?.slice(0,8) || '-'}</td>
                        <td className='px-3 py-1.5'>{t.end?.split('T')[1]?.slice(0,8) || '-'}</td>
                        <td className='px-3 py-1.5 text-right'><button onClick={()=> toggleExpand(id)} className='text-indigo-600 hover:underline'>{open? 'Hide':'View'}</button></td>
                      </tr>
                      {open && (
                        <tr className='border-t border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'>
                          <td colSpan={7} className='p-3'>
                            {renderLogContent(logSide, id)}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
                {(activeLog==='A'? rowsA : rowsB).length===0 && (
                  <tr><td colSpan={7} className='px-4 py-6 text-center text-slate-500'>No tasks match filters.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeLog==='Both' && (
          <div className='grid lg:grid-cols-2 gap-6'>
            <div className='rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 shadow-sm overflow-hidden'>
              <div className='px-4 py-2 text-xs font-semibold tracking-wide bg-slate-100/70 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300'>Log A</div>
              <table className='w-full text-xs'>
                <thead className='bg-slate-50 dark:bg-slate-800/40'>
                  <tr>
                    <th className='text-left px-3 py-2 font-semibold'>Status</th>
                    <th className='text-left px-3 py-2 font-semibold'>Task Path</th>
                    <th className='text-left px-3 py-2 font-semibold'>Stage</th>
                    <th className='text-left px-3 py-2 font-semibold'>Dur(s)</th>
                    <th className='text-left px-3 py-2 font-semibold'>Start</th>
                    <th className='text-left px-3 py-2 font-semibold'>End</th>
                    <th className='px-3 py-2'></th>
                  </tr>
                </thead>
                <tbody>
                  {rowsA.map(t=> {
                    const id = t.task_path;
                    const open = expanded[`${id}::A`];
                    return (
                      <React.Fragment key={id}>
                        <tr className='border-t border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/40'>
                          <td className='px-3 py-1.5'><span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${t.status==='Failed'?'bg-rose-600 text-white': t.status==='Skipped'?'bg-slate-500 text-white':'bg-emerald-600 text-white'}`}>{t.status}</span></td>
                          <td className='px-3 py-1.5 break-all font-mono'>{t.task_path}</td>
                          <td className='px-3 py-1.5'>{t.stage || 'root'}</td>
                          <td className='px-3 py-1.5'>{t.duration_seconds?.toFixed(2) ?? '-'}</td>
                          <td className='px-3 py-1.5'>{t.start?.split('T')[1]?.slice(0,8) || '-'}</td>
                          <td className='px-3 py-1.5'>{t.end?.split('T')[1]?.slice(0,8) || '-'}</td>
                          <td className='px-3 py-1.5 text-right'><button onClick={()=> toggleExpand(id,'A')} className='text-indigo-600 hover:underline'>{open? 'Hide':'View'}</button></td>
                        </tr>
                        {open && (
                          <tr className='border-t border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'>
                            <td colSpan={7} className='p-3'>{renderLogContent('A', id)}</td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                  {rowsA.length===0 && (
                    <tr><td colSpan={7} className='px-4 py-6 text-center text-slate-500'>No tasks match filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className='rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 shadow-sm overflow-hidden'>
              <div className='px-4 py-2 text-xs font-semibold tracking-wide bg-slate-100/70 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300'>Log B</div>
              <table className='w-full text-xs'>
                <thead className='bg-slate-50 dark:bg-slate-800/40'>
                  <tr>
                    <th className='text-left px-3 py-2 font-semibold'>Status</th>
                    <th className='text-left px-3 py-2 font-semibold'>Task Path</th>
                    <th className='text-left px-3 py-2 font-semibold'>Stage</th>
                    <th className='text-left px-3 py-2 font-semibold'>Dur(s)</th>
                    <th className='text-left px-3 py-2 font-semibold'>Start</th>
                    <th className='text-left px-3 py-2 font-semibold'>End</th>
                    <th className='px-3 py-2'></th>
                  </tr>
                </thead>
                <tbody>
                  {rowsB.map(t=> {
                    const id = t.task_path;
                    const open = expanded[`${id}::B`];
                    return (
                      <React.Fragment key={id}>
                        <tr className='border-t border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/40'>
                          <td className='px-3 py-1.5'><span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${t.status==='Failed'?'bg-rose-600 text-white': t.status==='Skipped'?'bg-slate-500 text-white':'bg-emerald-600 text-white'}`}>{t.status}</span></td>
                          <td className='px-3 py-1.5 break-all font-mono'>{t.task_path}</td>
                          <td className='px-3 py-1.5'>{t.stage || 'root'}</td>
                          <td className='px-3 py-1.5'>{t.duration_seconds?.toFixed(2) ?? '-'}</td>
                          <td className='px-3 py-1.5'>{t.start?.split('T')[1]?.slice(0,8) || '-'}</td>
                          <td className='px-3 py-1.5'>{t.end?.split('T')[1]?.slice(0,8) || '-'}</td>
                          <td className='px-3 py-1.5 text-right'><button onClick={()=> toggleExpand(id,'B')} className='text-indigo-600 hover:underline'>{open? 'Hide':'View'}</button></td>
                        </tr>
                        {open && (
                          <tr className='border-t border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-900/40'>
                            <td colSpan={7} className='p-3'>{renderLogContent('B', id)}</td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                  {rowsB.length===0 && (
                    <tr><td colSpan={7} className='px-4 py-6 text-center text-slate-500'>No tasks match filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className='text-[11px] text-slate-500 dark:text-slate-400'>
          {loadingA && <span>Loading Log A tasks… </span>}
          {mode==='compare' && loadingB && <span>Loading Log B tasks… </span>}
        </div>
      </main>
      <footer className='mt-auto py-4 text-center text-xs text-slate-500 dark:text-slate-500'>© {new Date().getFullYear()} Pipeline Log Analyzer</footer>
    </div>
  );
}
