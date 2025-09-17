import { createContext, ReactNode, useContext, useState } from 'react';

interface UploadApiContextType {
  // Primary (Log A)
  redisKey: string | null;
  Filename: string | null;
  uniqueExtractedFilesDir: string | null;
  setRedisKey: (redisKey: string | null) => void;
  setFilename: (filename: string | null) => void;
  setUniqueExtractedFilesDir: (uniqueExtractedFilesDir: string | null) => void;
  // Secondary (Log B) for compare mode
  redisKeyB: string | null;
  FilenameB: string | null;
  uniqueExtractedFilesDirB: string | null;
  setRedisKeyB: (redisKey: string | null) => void;
  setFilenameB: (filename: string | null) => void;
  setUniqueExtractedFilesDirB: (uniqueExtractedFilesDir: string | null) => void;
  // Mode
  mode: 'single' | 'compare';
  setMode: (mode: 'single' | 'compare') => void;
  // Helpers
  resetPrimary: () => void;
  resetSecondary: () => void;
}

const uploadApiContext = createContext<UploadApiContextType | undefined>(undefined);

export const UploadApiContextProvider = ({ children }: { children: ReactNode }) => {
  const [redisKey, setRedisKey] = useState<string | null>(null);
  const [Filename, setFilename] = useState<string | null>(null);
  const [uniqueExtractedFilesDir, setUniqueExtractedFilesDir] = useState<string | null>(null);

  const [redisKeyB, setRedisKeyB] = useState<string | null>(null);
  const [FilenameB, setFilenameB] = useState<string | null>(null);
  const [uniqueExtractedFilesDirB, setUniqueExtractedFilesDirB] = useState<string | null>(null);

  const [mode, setMode] = useState<'single' | 'compare'>('single');

  const resetPrimary = () => {
    setRedisKey(null);
    setFilename(null);
    setUniqueExtractedFilesDir(null);
  };

  const resetSecondary = () => {
    setRedisKeyB(null);
    setFilenameB(null);
    setUniqueExtractedFilesDirB(null);
  };

  return (
    <uploadApiContext.Provider
      value={{
        redisKey,
        Filename,
        uniqueExtractedFilesDir,
        setRedisKey,
        setFilename,
        setUniqueExtractedFilesDir,
        redisKeyB,
        FilenameB,
        uniqueExtractedFilesDirB,
        setRedisKeyB,
        setFilenameB,
        setUniqueExtractedFilesDirB,
        mode,
        setMode,
        resetPrimary,
        resetSecondary,
      }}
    >
      {children}
    </uploadApiContext.Provider>
  );
};

export const useUploadApiContext = () => {
  const context = useContext(uploadApiContext);
  if (context === undefined) {
    throw new Error('useUploadApiContext must be used within an UploadApiContextProvider');
  }
  return context;
};