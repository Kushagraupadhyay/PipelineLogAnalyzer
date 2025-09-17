"use client";
import axios from "axios"; // retained if needed elsewhere
import { apiClient } from '../../lib/api';
import React, { useState, useEffect, useCallback } from "react";
import { Chart, CategoryScale, LinearScale, Title, Tooltip, Legend, BarElement, TimeScale } from 'chart.js';
import 'chartjs-adapter-date-fns';
import nextDynamic from 'next/dynamic';
import { useUploadApiContext } from "../../context/UploadApiContext";
import Link from 'next/link';
import TopBar from '../../components/ui/TopBar';

const Bar = nextDynamic(() => import('react-chartjs-2').then(m => m.Bar), { ssr: false });
Chart.register(CategoryScale, LinearScale, TimeScale, BarElement, Title, Tooltip, Legend);

interface TaskRecord { task_path: string; file_name: string; stage: string; status: string; start: string | null; end: string | null; duration_seconds: number | null; }
interface StageRecord { stage: string; task_count: number; failed_count: number; skipped_count: number; success_count: number; total_duration_seconds: number; earliest_start: string | null; latest_end: string | null; }

export default function TimelineClient(){
  const { redisKey, Filename, uniqueExtractedFilesDir, redisKeyB, FilenameB, uniqueExtractedFilesDirB, mode } = useUploadApiContext();
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [stages, setStages] = useState<StageRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [tasksB, setTasksB] = useState<TaskRecord[]>([]);
  const [stagesB, setStagesB] = useState<StageRecord[]>([]);
  const [loadingB, setLoadingB] = useState(false);
  const [view, setView] = useState<'tasks' | 'stages'>('tasks');
  const [activeLog, setActiveLog] = useState<'A' | 'B' | 'Both'>('A');

  useEffect(()=>{ if (mode === 'single' && (activeLog === 'B' || activeLog === 'Both')) setActiveLog('A'); }, [mode, activeLog]);

  const fetchTimeline = useCallback((which: 'A' | 'B') => {
    if (which === 'A') {
      if (redisKey && Filename && uniqueExtractedFilesDir) {
        setLoading(true);
  apiClient().get('/api/timeline', { params: { redis_key: redisKey, filename: Filename, unique_extracted_files_dir: uniqueExtractedFilesDir } })
          .then(r => { setTasks(r.data.tasks || []); setStages(r.data.stages || []); })
          .catch(e => console.error('Error fetching timeline data (A)', e))
          .finally(()=> setLoading(false));
      } else { setTasks([]); setStages([]); }
    } else {
      if (redisKeyB && FilenameB && uniqueExtractedFilesDirB) {
        setLoadingB(true);
  apiClient().get('/api/timeline', { params: { redis_key: redisKeyB, filename: FilenameB, unique_extracted_files_dir: uniqueExtractedFilesDirB } })
          .then(r => { setTasksB(r.data.tasks || []); setStagesB(r.data.stages || []); })
          .catch(e => console.error('Error fetching timeline data (B)', e))
          .finally(()=> setLoadingB(false));
      } else { setTasksB([]); setStagesB([]); }
    }
  }, [redisKey, Filename, uniqueExtractedFilesDir, redisKeyB, FilenameB, uniqueExtractedFilesDirB]);

  useEffect(()=>{ fetchTimeline('A'); }, [fetchTimeline]);
  useEffect(()=>{ if (mode === 'compare') { fetchTimeline('B'); } }, [mode, fetchTimeline]);

  const sourceTasks = activeLog === 'A' ? tasks : activeLog === 'B' ? tasksB : [];
  const sourceStages = activeLog === 'A' ? stages : activeLog === 'B' ? stagesB : [];
  const loadingCurrent = activeLog === 'A' ? loading : activeLog === 'B' ? loadingB : (loading || loadingB);
  const statusColors: Record<string,string> = { Success:'#16a34a', Failed:'#dc2626', Skipped:'#6b7280' };

  const buildTaskChart = (records: TaskRecord[]) => {
    const vt = records.filter(t => t.start && t.end);
    const base = vt.length ? Math.min(...vt.map(t => new Date(t.start as string).getTime())) : 0;
    const durations = vt.map(t => { const s = new Date(t.start as string).getTime(); const e = new Date(t.end as string).getTime(); return [(s - base)/1000, (e - s)/1000]; });
    const colors = vt.map(t => statusColors[t.status] || '#2563eb');
    return { data:{ labels: vt.map(t => t.task_path), datasets:[ { label:'Offset (s)', data:durations.map(d=>d[0]), backgroundColor:'rgba(0,0,0,0)', stack:'time', borderWidth:0 }, { label:'Duration (s)', data:durations.map(d=>d[1]), backgroundColor:colors, borderColor:colors, borderWidth:1, stack:'time' } ] }, options:{ indexAxis: 'y' as const, responsive:true, plugins:{ legend:{ display:false }, tooltip:{ callbacks:{ label:(ctx:any)=>{ const t = vt[ctx.dataIndex]; if(!t) return ''; return `${t.task_path} | ${t.status} | Start:${t.start} | End:${t.end} | Dur:${t.duration_seconds ?? 'N/A'}s`; } } }, title:{ display:true, text:'Task Timeline (Relative Seconds)' } }, scales:{ x:{ stacked:true, title:{ display:true, text:'Seconds from first task start' } }, y:{ stacked:true } } } as any, valid: vt };
  };
  const buildStageChart = (records: StageRecord[]) => {
    const vs = records.filter(s => s.earliest_start && s.latest_end);
    const base = vs.length ? Math.min(...vs.map(s => new Date(s.earliest_start as string).getTime())) : 0;
    const durations = vs.map(s => { const sMs = new Date(s.earliest_start as string).getTime(); const eMs = new Date(s.latest_end as string).getTime(); return [(sMs-base)/1000, (eMs-sMs)/1000]; });
    const colors = vs.map(s => s.failed_count>0 ? '#dc2626' : '#16a34a');
    return { data:{ labels: vs.map(s=>s.stage), datasets:[ { label:'Offset (s)', data:durations.map(d=>d[0]), backgroundColor:'rgba(0,0,0,0)', stack:'time', borderWidth:0 }, { label:'Span (s)', data:durations.map(d=>d[1]), backgroundColor:colors, borderColor:colors, borderWidth:1, stack:'time' } ] }, options:{ indexAxis: 'y' as const, responsive:true, plugins:{ legend:{ display:false }, tooltip:{ callbacks:{ label:(ctx:any)=>{ const s = vs[ctx.dataIndex]; if(!s) return ''; return `${s.stage} | Tasks:${s.task_count} | Failed:${s.failed_count} | Skipped:${s.skipped_count} | Success:${s.success_count} | TotalSuccDur:${s.total_duration_seconds.toFixed(2)}s`; } } }, title:{ display:true, text:'Stage Rollups (Relative Seconds)' } }, scales:{ x:{ stacked:true, title:{ display:true, text:'Seconds from first stage start' } }, y:{ stacked:true } } } as any, valid: vs };
  };

  const { data: taskChartData, options: taskChartOptions, valid: validTasks } = buildTaskChart(sourceTasks);
  const { data: stageChartData, options: stageChartOptions, valid: validStages } = buildStageChart(sourceStages);

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 via-white to-slate-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 text-slate-800 dark:text-slate-200">
      <TopBar />
      <main className="flex flex-col flex-grow mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pt-20 pb-12 space-y-8">
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 shadow-sm p-4 flex flex-col gap-4 backdrop-blur">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-md border border-slate-300 dark:border-slate-600 overflow-hidden">
              <button onClick={() => setView('tasks')} className={`px-3 py-1.5 text-sm font-medium ${view==='tasks' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>Tasks</button>
              <button onClick={() => setView('stages')} className={`px-3 py-1.5 text-sm font-medium ${view==='stages' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>Stages</button>
            </div>
            {(loadingCurrent) && <span className="text-xs text-slate-500 dark:text-slate-400">Loading…</span>}
            {mode === 'compare' && (
              <div className="inline-flex rounded-md border border-slate-300 dark:border-slate-600 overflow-hidden ml-2">
                <button onClick={()=> setActiveLog('A')} className={`px-3 py-1.5 text-xs font-medium ${activeLog==='A' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>Log A</button>
                <button onClick={()=> setActiveLog('B')} className={`px-3 py-1.5 text-xs font-medium ${activeLog==='B' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>Log B</button>
                <button onClick={()=> setActiveLog('Both')} className={`px-3 py-1.5 text-xs font-medium ${activeLog==='Both' ? 'bg-indigo-600 text-white' : 'bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300'}`}>Both</button>
              </div>
            )}
            <div className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500"></span>Success</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500"></span>Failed</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-slate-500"></span>Skipped</span>
            </div>
            <div className="ml-auto flex gap-2">
              {mode === 'single' && (
                <Link href="/tasklogs" className="inline-flex items-center gap-1 rounded-md bg-slate-700 text-white text-xs font-medium px-3 py-1.5 shadow hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 dark:bg-slate-600 dark:hover:bg-slate-500">Task Logs</Link>
              )}
              {mode === 'compare' && (
                <>
                  <Link href="/tasklogs?log=A" className="inline-flex items-center gap-1 rounded-md bg-slate-700 text-white text-xs font-medium px-3 py-1.5 shadow hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 dark:bg-slate-600 dark:hover:bg-slate-500">Tasks A</Link>
                  <Link href="/tasklogs?log=B" className="inline-flex items-center gap-1 rounded-md bg-slate-700 text-white text-xs font-medium px-3 py-1.5 shadow hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 dark:bg-slate-600 dark:hover:bg-slate-500">Tasks B</Link>
                  <Link href="/tasklogs?log=Both" className="inline-flex items-center gap-1 rounded-md bg-slate-700 text-white text-xs font-medium px-3 py-1.5 shadow hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500 dark:bg-slate-600 dark:hover:bg-slate-500">Tasks Both</Link>
                </>
              )}
              <Link href='/uploadfile' className='text-xs px-3 py-1.5 rounded bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600'>Back</Link>
            </div>
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-2 items-center">
            <span className="font-medium">
              {activeLog === 'A' && (Filename || 'Log A')}
              {activeLog === 'B' && (FilenameB || 'Log B')}
              {activeLog === 'Both' && 'Log A + Log B'}
            </span>
            {activeLog !== 'Both' && sourceTasks.length > 0 && `Tasks: ${sourceTasks.length}`}{activeLog !== 'Both' && sourceStages.length > 0 && ` · Stages: ${sourceStages.length}`}
            {activeLog === 'Both' && (
              <>
                {tasks.length > 0 && <span>A Tasks: {tasks.length}</span>}
                {stages.length > 0 && <span>A Stages: {stages.length}</span>}
                {tasksB.length > 0 && <span>B Tasks: {tasksB.length}</span>}
                {stagesB.length > 0 && <span>B Stages: {stagesB.length}</span>}
              </>
            )}
            {mode === 'compare' && activeLog==='B' && (!redisKeyB || !FilenameB) && (
              <span className="text-rose-500">(Upload second log to view timeline)</span>
            )}
            {mode === 'compare' && activeLog==='Both' && (!redisKeyB || !FilenameB) && (
              <span className="text-rose-500">(Second log missing – only Log A data will show)</span>
            )}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 shadow-sm p-4 backdrop-blur">
          {activeLog !== 'Both' && view === 'tasks' && validTasks.length > 0 && <Bar data={taskChartData} options={taskChartOptions} />}
          {activeLog !== 'Both' && view === 'stages' && validStages.length > 0 && <Bar data={stageChartData} options={stageChartOptions} />}
          {activeLog === 'Both' && (
            <div className="flex flex-col gap-10">
              <div>
                <h3 className="text-sm font-semibold mb-2 text-slate-700 dark:text-slate-300">Log A</h3>
                {view === 'tasks' && tasks.filter(t=>t.start && t.end).length > 0 && (()=>{ const built = buildTaskChart(tasks); return <Bar data={built.data} options={built.options} />; })()}
                {view === 'stages' && stages.filter(s=>s.earliest_start && s.latest_end).length > 0 && (()=>{ const built = buildStageChart(stages); return <Bar data={built.data} options={built.options} />; })()}
                {view==='tasks' && tasks.filter(t=>t.start && t.end).length===0 && <p className="text-xs text-slate-500 dark:text-slate-400">Log A: no valid tasks.</p>}
                {view==='stages' && stages.filter(s=>s.earliest_start && s.latest_end).length===0 && <p className="text-xs text-slate-500 dark:text-slate-400">Log A: no valid stages.</p>}
              </div>
              <div>
                <h3 className="text-sm font-semibold mb-2 text-slate-700 dark:text-slate-300">Log B</h3>
                {view === 'tasks' && tasksB.filter(t=>t.start && t.end).length > 0 && (()=>{ const built = buildTaskChart(tasksB); return <Bar data={built.data} options={built.options} />; })()}
                {view === 'stages' && stagesB.filter(s=>s.earliest_start && s.latest_end).length > 0 && (()=>{ const built = buildStageChart(stagesB); return <Bar data={built.data} options={built.options} />; })()}
                {view==='tasks' && tasksB.filter(t=>t.start && t.end).length===0 && <p className="text-xs text-slate-500 dark:text-slate-400">Log B: {(!redisKeyB || !FilenameB) ? 'not uploaded yet.' : 'no valid tasks.'}</p>}
                {view==='stages' && stagesB.filter(s=>s.earliest_start && s.latest_end).length===0 && <p className="text-xs text-slate-500 dark:text-slate-400">Log B: {(!redisKeyB || !FilenameB) ? 'not uploaded yet.' : 'no valid stages.'}</p>}
              </div>
            </div>
          )}
          {activeLog !== 'Both' && (!loadingCurrent && view==='tasks' && validTasks.length===0) && <p className="text-sm text-slate-500 dark:text-slate-400">No tasks with valid start/end timestamps.</p>}
          {activeLog !== 'Both' && (!loadingCurrent && view==='stages' && validStages.length===0) && <p className="text-sm text-slate-500 dark:text-slate-400">No stages with valid time span.</p>}
        </div>
      </main>
      <footer className="mt-auto py-4 text-center text-xs text-slate-500 dark:text-slate-500">© {new Date().getFullYear()} Pipeline Log Analyzer</footer>
    </div>
  );
}
