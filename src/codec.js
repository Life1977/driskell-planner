// Plan data <-> short text. Outlook gives an add-in 32,000 characters in the mailbox, so it is compressed.
import { deflateSync, inflateSync, strToU8, strFromU8 } from 'fflate';

export const LIMIT = 31000;
export const EMPTY = { v: 1, savedAt: 0, projects: [], inputs: [] };

// Any JSON value <-> short text.
export function pack(doc) {
  const bytes = deflateSync(strToU8(JSON.stringify(doc)), { level: 9 });
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function unpackAny(text) {
  return JSON.parse(strFromU8(inflateSync(Uint8Array.from(atob(text), c => c.charCodeAt(0)))));
}

export const unpack = text => normalize(unpackAny(text));

const isDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s);

// Accepts a planner backup, or the Mac app's projects.json (a bare list of projects).
export function normalize(raw) {
  const doc = Array.isArray(raw) ? { projects: raw } : raw;
  if (!doc || !Array.isArray(doc.projects)) throw new Error('This is not a planner file.');
  for (const p of doc.projects) {
    if (!p || !p.id || typeof p.name !== 'string' || !Array.isArray(p.tasks)) throw new Error('A project in this file is damaged.');
    for (const t of p.tasks) {
      if (!t || !t.id || !isDay(t.start) || !isDay(t.end) || !(t.intensity >= 1 && t.intensity <= 4)) {
        throw new Error(`A task in "${p.name}" is damaged.`);
      }
    }
  }
  return { v: 1, savedAt: doc.savedAt || 0, projects: doc.projects, inputs: Array.isArray(doc.inputs) ? doc.inputs : [] };
}
