"use client";
import React from 'react';
import { UploadApiContextProvider } from '../context/UploadApiContext';

export const Providers: React.FC<{children: React.ReactNode}> = ({children}) => {
  return (
    <UploadApiContextProvider>
      {children}
    </UploadApiContextProvider>
  );
};
