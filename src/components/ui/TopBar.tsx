"use client";
import React from 'react';
import { SunIcon, MoonIcon } from '@heroicons/react/24/outline';
import ThemeToggle from './ThemeToggle';
import Link from 'next/link';
import Image from 'next/image';

const TopBar: React.FC = () => {
  return (
    <header className="backdrop-blur supports-[backdrop-filter]:bg-white/60 dark:supports-[backdrop-filter]:bg-slate-900/60 bg-white/70 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-700 sticky top-0 z-40">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between">
        <Link href="/uploadfile" className="flex items-center gap-3 group">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md ring-1 ring-slate-300 dark:ring-slate-600 bg-white dark:bg-slate-800 shadow group-hover:scale-105 transition-transform">
            <Image src="/microsoft.svg" alt="Microsoft Logo" width={24} height={24} priority />
          </span>
          <h1 className="text-lg font-semibold tracking-tight text-slate-800 dark:text-slate-100 group-hover:opacity-90">Pipeline Log Analyzer</h1>
        </Link>
        <div className="flex items-center gap-4">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
};

export default TopBar;
