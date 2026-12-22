// Reads an Outlook calendar file into the small list the planner shows.
import ICAL from 'ical.js';
import { formatDate, addDays } from './shared.js';

const NO_NAMES = new Set(['busy', 'free', 'tentative', 'away', 'working elsewhere', 'out of office']);
const MAX_STEPS = 20000; // stops a damaged repeat rule from running forever

// Short, stable id, so a task can remember its event without taking much mailbox space.
function shortId(text) {
  let a = 0x811c9dc5;
  let b = 0x1b873593;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193);
    b = Math.imul(b ^ text.charCodeAt(i), 0x5bd1e995);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

export function readCalendar(text, today = new Date()) {
  const root = new ICAL.Component(ICAL.parse(text));
  if (root.name !== 'vcalendar') throw new Error('This is not a calendar file.');
  root.getAllSubcomponents('vtimezone').forEach(z => ICAL.TimezoneService.register(z));

  const from = new Date(today.getFullYear(), today.getMonth() - 1, today.getDate());
  const to = new Date(today.getFullYear() + 1, today.getMonth(), today.getDate() + 1);
  const found = new Map();

  function add(item, startTime, endTime, key, repeating) {
    if (String(item.component.getFirstPropertyValue('status')).toUpperCase() === 'CANCELLED') return;
    const start = startTime.toJSDate();
    const end = endTime.toJSDate();
    if (start >= to || end < from || (end <= from && end > start)) return;
    // An end is the moment the event is over, so midnight belongs to the day before.
    const last = end > start ? new Date(end.getTime() - 1) : start;
    found.set(key, {
      id: shortId(key),
      name: (item.summary || '').trim() || '(No title)',
      start: formatDate(start),
      end: formatDate(last),
      time: startTime.isDate ? '' : start.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      minutes: startTime.isDate ? -1 : start.getHours() * 60 + start.getMinutes(),
      repeating,
    });
  }

  const series = new Map();
  const changed = [];
  for (const component of root.getAllSubcomponents('vevent')) {
    const event = new ICAL.Event(component);
    if (!event.startDate) continue;
    if (event.isRecurrenceException()) changed.push(event);
    else if (event.isRecurring()) series.set(event.uid, event);
    else add(event, event.startDate, event.endDate, event.uid, false);
  }
  for (const event of changed) {
    const parent = series.get(event.uid);
    if (parent) parent.relateException(event);
    else add(event, event.startDate, event.endDate, `${event.uid}|${event.recurrenceId}`, false);
  }
  for (const event of series.values()) {
    const rule = event.component.getFirstPropertyValue('rrule');
    const often = !!rule && ['DAILY', 'WEEKLY'].includes(rule.freq);
    const steps = event.iterator();
    for (let n = 0, next = steps.next(); next && n < MAX_STEPS; n++, next = steps.next()) {
      if (next.toJSDate() >= to) break;
      const once = event.getOccurrenceDetails(next);
      add(once.item, once.startDate, once.endDate, `${event.uid}|${once.recurrenceId}`, often);
    }
  }

  const events = [...found.values()].sort((a, b) =>
    a.start.localeCompare(b.start) || b.end.localeCompare(a.end) || a.minutes - b.minutes);
  const named = events.some(e => !NO_NAMES.has(e.name.toLowerCase()));
  return { events, named, from: formatDate(from), to: formatDate(addDays(to, -1)) };
}
