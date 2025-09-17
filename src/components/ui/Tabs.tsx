"use client";
import React, { useState } from 'react';

interface TabConfig { key: string; label: string; count?: number; }
interface TabsProps { tabs: TabConfig[]; initial?: string; onChange?: (k:string)=>void; }

export const Tabs: React.FC<TabsProps> = ({ tabs, initial, onChange }) => {
  const [active, setActive] = useState(initial || tabs[0].key);
  const click = (k:string) => { setActive(k); onChange?.(k); };
  return (
    <div className="w-full">
      <div className="flex gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 backdrop-blur p-1">
        {tabs.map(t => (
          <button key={t.key} onClick={()=>click(t.key)} className={`flex-1 relative rounded-sm px-3 py-1.5 text-sm font-medium transition
            ${active===t.key ? 'bg-gradient-to-r from-indigo-500 to-sky-500 text-white shadow' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60'}`}> 
            {t.label}{typeof t.count==='number' && <span className="ml-1 text-[10px] opacity-80">{t.count}</span>}
          </button>
        ))}
      </div>
    </div>
  );
};

export default Tabs;
