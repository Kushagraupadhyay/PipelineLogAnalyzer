'use client';

import { useEffect, useState } from 'react';
import { getApiBase } from '@/lib/api';

export function DebugBackendUrl() {
  const [info, setInfo] = useState<any>({});

  useEffect(() => {
    // Check various ways the backend URL might be available
    const debugInfo = {
      windowVar: (window as any).__PIPELINE_BACKEND_URL,
      processEnv: process.env.NEXT_PUBLIC_BACKEND_URL,
      getApiBase: getApiBase(),
      timestamp: new Date().toISOString(),
      location: window.location.origin,
    };
    
    setInfo(debugInfo);
    console.log('Debug Backend URL Info:', debugInfo);

    // Manual injection for debugging purposes
    if (typeof window !== 'undefined') {
      const windowAny = window as any;
      if (!windowAny.__PIPELINE_BACKEND_URL) {
        console.log('Manually injecting backend URL from debug component');
        windowAny.__PIPELINE_BACKEND_URL = 'https://pipelineloganalyzer-hmg5c7d8abgtfbf3.centralindia-01.azurewebsites.net';
        console.log('After manual injection:', windowAny.__PIPELINE_BACKEND_URL);
      }
    }
  }, []);

  return (
    <div style={{ 
      position: 'fixed', 
      bottom: 10, 
      right: 10, 
      background: 'rgba(0,0,0,0.8)', 
      color: 'white', 
      padding: '10px', 
      fontSize: '12px',
      borderRadius: '4px',
      maxWidth: '400px',
      wordBreak: 'break-all',
      zIndex: 9999
    }}>
      <div><strong>Backend URL Debug:</strong></div>
      <div>Window Var: {info.windowVar || '(undefined)'}</div>
      <div>Process Env: {info.processEnv || '(undefined)'}</div>
      <div>getApiBase(): {info.getApiBase || '(empty)'}</div>
      <div>Current Origin: {info.location}</div>
    </div>
  );
}