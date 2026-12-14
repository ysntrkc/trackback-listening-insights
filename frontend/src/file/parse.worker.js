// Reads the chosen files off the main thread, so a large export does not freeze the page.
// Nothing here touches the network: the files stay on this device.
import { unzipSync, strFromU8 } from 'fflate';
import { collect, demoRecords, isHistoryFile } from './history.js';

// A damaged history file stops the import: a silent gap would show a wrong history
const parse = (bytes, name) => {
  try {
    return JSON.parse(strFromU8(bytes));
  } catch {
    throw new Error(`${name.split('/').pop()} is damaged or is not a JSON file. Download your data again from Spotify, or leave this file out.`);
  }
};

const read = async (files) => {
  const parsed = [];
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (/\.zip$/i.test(file.name)) {
      let entries;
      try {
        entries = unzipSync(bytes, { filter: (entry) => isHistoryFile(entry.name) });
      } catch {
        throw new Error(`${file.name} could not be opened as a ZIP file.`);
      }
      parsed.push(...Object.entries(entries).map(([name, data]) => parse(data, name)));
    } else {
      parsed.push(parse(bytes, file.name));
    }
  }
  return parsed;
};

self.onmessage = async ({ data }) => {
  try {
    const history = collect(data.demo ? [demoRecords()] : await read(data.files));
    self.postMessage({ history }, [history.t.buffer, history.ms.buffer, history.item.buffer]);
  } catch (error) {
    self.postMessage({ error: error.message || 'The files could not be read.' });
  }
};
