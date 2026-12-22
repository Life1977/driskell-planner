// Connects the planner window to the side panel, and replaces the browser pop-ups Outlook blocks.
import { pack, unpack, unpackAny } from './codec.js';

// New tasks go to whoever holds most of the tasks already in the plan.
export function defaultAssignee() {
  const counts = {};
  for (const p of latest?.projects ?? []) {
    for (const t of p.tasks) if (t.assignee) counts[t.assignee] = (counts[t.assignee] || 0) + 1;
  }
  return Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || '';
}

let banner;
function setBanner(text) {
  if (!banner) {
    banner = document.createElement('div');
    banner.className = 'save-error';
    banner.setAttribute('role', 'alert');
    document.body.append(banner);
  }
  banner.textContent = text;
  banner.hidden = !text;
}

const listeners = [];
const calendarListeners = [];
let latest = null;
let calendar = null;
let unanswered = null;

function receive(raw) {
  const m = JSON.parse(raw);
  if (m.type === 'data') {
    latest = unpack(m.plan);
    listeners.forEach(fn => fn(latest));
    setBanner('');
  } else if (m.type === 'calendar') {
    calendar = unpackAny(m.calendar);
    calendarListeners.forEach(fn => fn(calendar));
  } else if (m.type === 'notice') {
    notify(m.message);
  } else if (m.type === 'saved') {
    clearTimeout(unanswered);
    setBanner('');
  } else if (m.type === 'error') {
    clearTimeout(unanswered);
    setBanner(`Not saved: ${m.message}`);
  }
}

export const store = {
  onData(fn) {
    listeners.push(fn);
    if (latest) fn(latest);
    return () => listeners.splice(listeners.indexOf(fn), 1);
  },
  onCalendar(fn) {
    calendarListeners.push(fn);
    if (calendar) fn(calendar);
    return () => calendarListeners.splice(calendarListeners.indexOf(fn), 1);
  },
  // null removes the calendar.
  saveCalendar(next) {
    calendar = next;
    Office.context.ui.messageParent(JSON.stringify({ type: 'calendar', calendar: next && pack(next) }));
  },
  openLink(url) {
    Office.context.ui.messageParent(JSON.stringify({ type: 'open', url }));
  },
  save({ projects, inputs }) {
    latest = { v: 1, savedAt: Date.now(), projects, inputs };
    const plan = pack(latest);
    Office.context.ui.messageParent(JSON.stringify({ type: 'save', plan }));
    clearTimeout(unanswered);
    unanswered = setTimeout(() => setBanner('Not saved: Outlook is not answering. Close this window and open the planner again.'), 15000);
  },
};

Office.onReady(() => {
  Office.context.ui.addHandlerAsync(
    Office.EventType.DialogParentMessageReceived,
    e => receive(e.message),
    () => Office.context.ui.messageParent(JSON.stringify({ type: 'ready' })),
  );
  setTimeout(() => { if (!latest) setBanner('Your plan has not loaded. Close this window and open the planner again.'); }, 10000);
});

export function notify(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = text;
  document.body.append(el);
  setTimeout(() => el.remove(), 4000);
}

function ask(text, value) {
  return new Promise(resolve => {
    const d = document.createElement('dialog');
    d.className = 'ask';
    const form = document.createElement('form');
    form.method = 'dialog';
    const label = document.createElement('label');
    label.textContent = text;
    form.append(label);
    let input;
    if (value !== undefined) {
      input = document.createElement('input');
      input.value = value;
      label.append(input);
    }
    const row = document.createElement('div');
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Cancel';
    cancel.addEventListener('click', () => d.close(''));
    const ok = document.createElement('button');
    ok.value = 'ok';
    ok.textContent = input ? 'Create' : 'Delete';
    ok.className = input ? 'primary' : 'danger';
    row.append(cancel, ok);
    form.append(row);
    d.append(form);
    d.addEventListener('close', () => {
      d.remove();
      resolve(d.returnValue === 'ok' ? (input ? input.value.trim() : true) : (input ? '' : false));
    });
    document.body.append(d);
    d.showModal();
    input?.select();
  });
}
export const askConfirm = text => ask(text);
export const askText = (text, value) => ask(text, value);
