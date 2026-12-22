// Runs in the side panel, the only place Outlook lets an add-in reach mailbox storage.
import { pack, unpack, EMPTY, LIMIT } from './codec.js';

const KEY = 'plan';
const CACHE = 'planner-cache';

function readCache() {
  try { return localStorage.getItem(CACHE); } catch { return null; }
}
function writeCache(text) {
  try { localStorage.setItem(CACHE, text); } catch { /* the mailbox copy is the real one */ }
}
function tryUnpack(text) {
  try { return text ? unpack(text) : null; } catch { return null; }
}

// A stored plan that cannot be read raises an error, so it is never replaced by an empty one.
export function loadPlan() {
  const stored = Office.context.roamingSettings.get(KEY);
  const local = tryUnpack(readCache());
  let remote = null;
  if (stored) {
    remote = tryUnpack(stored);
    if (!remote && !local) throw new Error('The saved plan could not be read.');
  }
  if (remote && local) return local.savedAt > remote.savedAt ? local : remote;
  return remote || local || EMPTY;
}

let pending = null;
let running = null;

// One save at a time; the newest waiting change wins.
export function savePlan(doc) {
  const text = pack(doc);
  writeCache(text);
  if (text.length > LIMIT) return Promise.reject(new Error('The plan is too big for Outlook storage. Delete some old tasks.'));
  pending = text;
  if (!running) running = drain().finally(() => { running = null; });
  return running;
}

async function drain() {
  while (pending !== null) {
    const text = pending;
    pending = null;
    Office.context.roamingSettings.set(KEY, text);
    await new Promise((ok, fail) => Office.context.roamingSettings.saveAsync(r =>
      r.status === Office.AsyncResultStatus.Succeeded ? ok() : fail(new Error(r.error.message))));
  }
}
