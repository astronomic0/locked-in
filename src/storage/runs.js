// Finished runs, kept in IndexedDB on this device.
import { readRun } from '../core/records.js';

const STORE = 'runs';

const done = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

function open() {
  const request = indexedDB.open('locked-in', 1);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
  return done(request);
}

/** Runs `work` in one transaction: either all of it is saved or none of it. */
async function transaction(mode, work) {
  const db = await open();
  try {
    const tx = db.transaction(STORE, mode);
    const finished = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
    });
    const request = work(tx.objectStore(STORE));
    await finished;
    return request?.result;
  } finally {
    db.close();
  }
}

export const loadRuns = async () => (await transaction('readonly', (store) => store.getAll())).map(readRun).filter(Boolean);
export const addRun = (run) => transaction('readwrite', (store) => void store.put(run));
export const replaceRuns = (runs) =>
  transaction('readwrite', (store) => {
    store.clear();
    for (const run of runs) store.put(run);
  });
