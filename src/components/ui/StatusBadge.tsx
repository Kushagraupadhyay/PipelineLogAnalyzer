import React from 'react';

interface Props { status: string }

const colorMap: Record<string,{bg:string;dot:string;text:string}> = {
  Success: { bg: 'bg-emerald-50 dark:bg-emerald-900/20', dot: 'bg-emerald-500', text:'text-emerald-700 dark:text-emerald-300' },
  Failed: { bg: 'bg-rose-50 dark:bg-rose-900/20', dot: 'bg-rose-500', text:'text-rose-700 dark:text-rose-300' },
  Skipped:{ bg: 'bg-slate-100 dark:bg-slate-700/40', dot: 'bg-slate-400', text:'text-slate-600 dark:text-slate-300' },
  Default:{ bg: 'bg-indigo-50 dark:bg-indigo-900/30', dot: 'bg-indigo-500', text:'text-indigo-700 dark:text-indigo-300' }
};

const StatusBadge: React.FC<Props> = ({ status }) => {
  const style = colorMap[status] || colorMap.Default;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${style.bg} ${style.text} ring-1 ring-inset ring-slate-200 dark:ring-slate-600`}> 
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`}></span>
      {status}
    </span>
  );
};

export default StatusBadge;
