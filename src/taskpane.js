import { pack, unpack, normalize } from './codec.js';
import { loadPlan, savePlan } from './mailbox.js';

const $ = id => document.getElementById(id);
const say = text => { $('status').textContent = text; };
let dialog = null;
let current = null;

function describe() {
  const tasks = current.projects.reduce((n, p) => n + p.tasks.length, 0);
  $('summary').textContent = `${current.projects.length} projects, ${tasks} tasks`;
}

function sendPlan() {
  dialog.messageChild(JSON.stringify({ type: 'data', plan: pack(current) }));
}

async function onMessage(e) {
  const m = JSON.parse(e.message);
  if (m.type === 'ready') return sendPlan();
  if (m.type !== 'save') return;
  const from = dialog;
  let reply = { type: 'saved' };
  try {
    current = unpack(m.plan);
    describe();
    await savePlan(current);
    say('Saved in your mailbox.');
  } catch (err) {
    reply = { type: 'error', message: err.message };
    say(`Not saved: ${err.message}`);
  }
  if (dialog && dialog === from) dialog.messageChild(JSON.stringify(reply));
}

function openPlanner() {
  if (dialog || !current) return;
  $('open').disabled = true;
  const url = new URL('planner.html', location.href).href;
  Office.context.ui.displayDialogAsync(url, { width: 92, height: 90, displayInIframe: true }, r => {
    if (r.status !== Office.AsyncResultStatus.Succeeded) {
      $('open').disabled = false;
      say(`The planner window did not open: ${r.error.message}`);
      return;
    }
    dialog = r.value;
    say('Planner is open. Keep this panel open while you use it.');
    dialog.addEventHandler(Office.EventType.DialogMessageReceived, onMessage);
    dialog.addEventHandler(Office.EventType.DialogEventReceived, () => {
      dialog = null;
      $('open').disabled = false;
      say('');
    });
  });
}

async function importText(text) {
  try {
    if (dialog) throw new Error('Close the planner window first.');
    const doc = normalize(JSON.parse(text));
    const had = current.projects.length;
    if (had && !$('replace').checked) throw new Error(`Tick the box to replace the ${had} projects already here.`);
    // The Mac app keeps projects and console entries in separate files, so keep the entries already here.
    current = { ...doc, inputs: doc.inputs.length ? doc.inputs : current.inputs, savedAt: Date.now() };
    await savePlan(current);
    describe();
    $('replace').checked = false;
    $('text').value = '';
    say('Loaded and saved in your mailbox.');
  } catch (err) {
    say(err instanceof SyntaxError ? 'That text is not a planner file.' : err.message);
  }
}

Office.onReady(() => {
  $('open').addEventListener('click', openPlanner);
  $('load').addEventListener('click', () => importText($('text').value));
  $('file').addEventListener('change', async e => {
    const [file] = e.target.files;
    if (file) await importText(await file.text());
    e.target.value = '';
  });
  $('backup').addEventListener('click', () => {
    $('text').value = JSON.stringify(current, null, 2);
    $('text').select();
    say('Copy the selected text and keep it somewhere safe.');
  });
  try {
    current = loadPlan();
    describe();
    openPlanner();
  } catch (err) {
    say(`${err.message} Nothing has been changed.`);
    $('open').disabled = true;
  }
});
