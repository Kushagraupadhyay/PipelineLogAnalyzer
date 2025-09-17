'use client';

import { useState, useEffect } from 'react';
import { getApiBase, pingBackend } from '@/lib/api';

/**
 * Debug component that shows the backend URL configuration and connection status.
 * Only visible in development mode or when explicitly enabled.
 */
export default function BackendUrlDebugger({ alwaysShow = false }: { alwaysShow?: boolean }) {
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [apiBase, setApiBase] = useState<string>('');
  const [envSource, setEnvSource] = useState<string>('');
  const [isVisible, setIsVisible] = useState<boolean>(false);

  // Determine if this component should be visible
  useEffect(() => {
    const isDev = process.env.NODE_ENV === 'development';
    const hasDebugParam = typeof window !== 'undefined' && 
      new URLSearchParams(window.location.search).has('debug_backend');
    
    setIsVisible(isDev || alwaysShow || hasDebugParam);
  }, [alwaysShow]);

  // Check connection and determine source
  useEffect(() => {
    if (!isVisible) return;

    const base = getApiBase();
    setApiBase(base);

    // Determine where the URL is coming from
    if (typeof window !== 'undefined') {
      if (process.env.NEXT_PUBLIC_BACKEND_URL) {
        setEnvSource('NEXT_PUBLIC_BACKEND_URL');
      } else if (window.__PIPELINE_BACKEND_URL) {
        setEnvSource('window.__PIPELINE_BACKEND_URL');
      } else if (window.location.hostname === 'localhost') {
        setEnvSource('localhost fallback');
      } else {
        setEnvSource('hardcoded fallback');
      }

      // Check connection
      pingBackend().then(setIsConnected);
    }
  }, [isVisible]);

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 p-4 bg-white dark:bg-gray-800 shadow-lg rounded-lg border-2 border-amber-500 max-w-md">
      <h3 className="text-lg font-semibold mb-2 flex items-center">
        <span className="mr-2">🔌</span> Backend Connection Status
        <button 
          onClick={() => setIsVisible(false)}
          className="ml-auto text-gray-500 hover:text-gray-700"
        >
          ✕
        </button>
      </h3>
      <div className="space-y-2 text-sm">
        <div>
          <span className="font-medium">URL: </span>
          <code className="px-1 py-0.5 bg-gray-100 dark:bg-gray-700 rounded">{apiBase || 'Not set'}</code>
        </div>
        <div>
          <span className="font-medium">Source: </span>
          <span className="px-1 py-0.5 bg-blue-100 dark:bg-blue-900 rounded">{envSource}</span>
        </div>
        <div>
          <span className="font-medium">Status: </span>
          {isConnected === null ? (
            <span className="px-2 py-0.5 bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 rounded">Checking...</span>
          ) : isConnected ? (
            <span className="px-2 py-0.5 bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 rounded">Connected</span>
          ) : (
            <span className="px-2 py-0.5 bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200 rounded">Disconnected</span>
          )}
        </div>
        <div className="pt-1">
          <button
            onClick={() => pingBackend().then(setIsConnected)}
            className="px-2 py-1 bg-blue-500 hover:bg-blue-600 text-white rounded text-xs"
          >
            Recheck Connection
          </button>
        </div>
      </div>
    </div>
  );
}

// Add TypeScript global declaration
declare global {
  interface Window {
    __PIPELINE_BACKEND_URL?: string;
  }
}