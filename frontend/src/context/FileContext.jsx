import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';

// The uploaded history lives only in memory: closing or reloading the tab forgets it
const FileContext = createContext(null);

const EMPTY = { history: null, demo: false, reading: false, error: null };
const NOTHING_FOUND =
  'These files have no listening history. Choose the ZIP from Spotify, or the files named ' +
  'Streaming_History or StreamingHistory inside it.';

export const FileProvider = ({ children }) => {
  const [state, setState] = useState(EMPTY);

  const read = useCallback((message) => {
    setState({ ...EMPTY, reading: true });
    const worker = new Worker(new URL('../file/parse.worker.js', import.meta.url), { type: 'module' });
    const done = (next) => {
      worker.terminate();
      setState({ ...EMPTY, ...next });
    };
    worker.onmessage = ({ data }) => {
      if (data.error) done({ error: data.error });
      else if (!data.history.t.length) done({ error: NOTHING_FOUND });
      else done({ history: data.history, demo: Boolean(message.demo) });
    };
    worker.onerror = () => done({ error: 'The files could not be read. Try again, or try fewer files.' });
    worker.postMessage(message);
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      readFiles: (files) => read({ files: [...files] }),
      readDemo: () => read({ demo: true }),
      forget: () => setState(EMPTY),
    }),
    [state, read],
  );

  return <FileContext.Provider value={value}>{children}</FileContext.Provider>;
};

export const useFile = () => useContext(FileContext);
