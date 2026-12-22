// The Outlook row at the top of the timeline, and its windows.
import React, { useEffect, useRef, useState } from 'react';
import { btnStyle, inputStyle, labelStyle, daysBetween, formatDate, addDays, parseDate, INTENSITY_LABELS } from './shared.js';
import { store, notify, askConfirm } from './bridge.js';
import { calendarLink } from './link.js';
import { readCalendar } from './ics.js';

const LANE = 24;
export const MARK = 10; // width of a one-day mark whose name sits beside it
const MAX_LANES = 8;
const SLATE = '#4a5a70';

export const isMultiDay = e => e.start !== e.end;
export const labelWidth = (text, px = 6.2) => Math.min(170, Math.ceil(text.length * px) + 14);
const when = e => (isMultiDay(e) ? `${e.start} to ${e.end}` : e.start) + (e.time ? `, ${e.time}` : '');

// Packs events into rows wide enough for their names. What does not fit becomes a "+3" on its day.
export function layoutCalendar(events, viewStart, totalDays, zoom) {
  const laneEnds = [];
  const placed = [];
  const hidden = new Map();
  const ordered = [...events].sort((a, b) =>
    isMultiDay(b) - isMultiDay(a) || a.start.localeCompare(b.start) || a.minutes - b.minutes);
  for (const event of ordered) {
    const first = Math.max(0, daysBetween(viewStart, parseDate(event.start)));
    const last = Math.min(totalDays - 1, daysBetween(viewStart, parseDate(event.end)));
    if (last < 0 || first >= totalDays) continue;
    const left = first * zoom;
    const days = (last - first + 1) * zoom - 3;
    const inside = days >= labelWidth(event.name);
    const bar = first === last && !inside ? MARK : days;
    const width = inside ? days : bar + labelWidth(event.name);
    let lane = 0;
    while (lane < MAX_LANES && (laneEnds[lane] || []).some(s => left < s.right && left + width > s.left)) lane++;
    if (lane === MAX_LANES) {
      for (let d = first; d <= last; d++) hidden.set(d, (hidden.get(d) || 0) + 1);
      continue;
    }
    (laneEnds[lane] ||= []).push({ left, right: left + width + 3 });
    placed.push({ event, lane, left, width, bar, textLeft: inside ? 0 : bar });
  }
  const lanes = laneEnds.length + (hidden.size ? 1 : 0);
  return {
    placed, laneCount: laneEnds.length, height: Math.max(1, lanes) * LANE + 8, total: events.length,
    hidden: [...hidden].map(([day, count]) => {
      const date = formatDate(addDays(viewStart, day));
      return { left: day * zoom, width: zoom, count, date, events: events.filter(e => e.start <= date && e.end >= date) };
    }),
  };
}

export function CalendarLeft({ calendar, layout, open, onToggle, onRepeating }) {
  const age = Math.floor((Date.now() - calendar.loadedAt) / 86400000);
  return (
    <div style={{ borderBottom: '1px solid #eee', background: '#fff' }}>
      <div style={{ background: SLATE, color: '#fff' }}>
        <div onClick={onToggle} style={{ height: 38, display: 'flex', alignItems: 'center', gap: 6, padding: '0 12px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
          <span style={{ fontSize: 10 }}>{open ? '▼' : '▶'}</span>Outlook Calendar
        </div>
        <div style={{ height: 26, display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px 0 38px', background: 'rgba(0,0,0,0.15)', fontSize: 10 }}>
          <span>{layout.total} events</span>
          <button onClick={onRepeating} style={{ border: 0, borderRadius: 3, padding: '2px 6px', fontSize: 10, color: '#fff', background: 'rgba(255,255,255,0.2)', cursor: 'pointer', fontFamily: 'inherit' }}>
            {calendar.showRepeating ? 'Hide weekly' : 'Show weekly'}
          </button>
        </div>
      </div>
      {open && (
        <div style={{ height: layout.height, padding: '8px 12px 0 20px', fontSize: 11, color: age > 7 ? '#b3261e' : '#777' }}>
          Loaded {formatDate(new Date(calendar.loadedAt))}{age > 7 && `, ${age} days ago`}
        </div>
      )}
    </div>
  );
}

export function CalendarLanes({ layout, open, onEvents }) {
  return (
    <div style={{ position: 'relative', borderBottom: '1px solid #eee' }}>
      <div style={{ height: 38, background: SLATE }} />
      <div style={{ height: 26, background: SLATE, boxShadow: 'inset 0 0 0 99px rgba(0,0,0,0.15)' }} />
      {open && (
        <div style={{ position: 'relative', height: layout.height }}>
          {layout.placed.map(({ event, lane, left, width, bar, textLeft }) => (
            <div key={event.id} className="outlook-event" title={`${event.name}\n${when(event)}`} onClick={() => onEvents([event])}
              style={{ position: 'absolute', left: left + 1, top: 4 + lane * LANE, width, height: LANE - 4, zIndex: 20, cursor: 'pointer' }}>
              <div style={{ position: 'absolute', inset: 0, width: bar, background: '#dbe3ee', border: `1px solid ${SLATE}`, borderRadius: 4 }} />
              <div style={{ position: 'relative', marginLeft: textLeft, padding: '0 5px', lineHeight: `${LANE - 4}px`, fontSize: 11, color: '#1f2a38', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{event.name}</div>
            </div>
          ))}
          {layout.hidden.map(day => (
            <button key={day.date} onClick={() => onEvents(day.events)} title={`All events on ${day.date}`}
              style={{ position: 'absolute', left: day.left + 1, top: 4 + layout.laneCount * LANE, width: day.width - 3, height: LANE - 6, zIndex: 20, padding: 0, border: 0, borderRadius: 4, background: SLATE, color: '#fff', fontSize: 9, cursor: 'pointer' }}>
              +{day.count}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Modal({ title, width, onClose, children }) {
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.45)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div role="dialog" aria-label={title} onClick={e => e.stopPropagation()} style={{ background: '#fff', borderRadius: 12, padding: 28, width, maxWidth: '90vw', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,.3)', fontSize: 13, lineHeight: 1.5 }}>
        <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>{title}</h3>
        {children}
      </div>
    </div>
  );
}

export function EventModal({ events, projects, onAdd, onClose }) {
  const [projectId, setProjectId] = useState(projects[0]?.id || '');
  const [intensity, setIntensity] = useState(2);
  const added = new Set(projects.flatMap(p => p.tasks.map(t => t.eventId)).filter(Boolean));
  return (
    <Modal title={events.length === 1 ? 'Outlook event' : `${events.length} Outlook events`} width={460} onClose={onClose}>
      {projects.length > 0 ? (
        <div style={{ display: 'flex', gap: 12, marginBottom: 14 }}>
          <label style={{ ...labelStyle, flex: 1, marginTop: 0 }}>Project
            <select value={projectId} onChange={e => setProjectId(e.target.value)} style={inputStyle}>
              {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label style={{ ...labelStyle, flex: 1, marginTop: 0 }}>Intensity
            <select value={intensity} onChange={e => setIntensity(Number(e.target.value))} style={inputStyle}>
              {[1, 2, 3, 4].map(i => <option key={i} value={i}>{INTENSITY_LABELS[i]}</option>)}
            </select>
          </label>
        </div>
      ) : <p>Create a project first, then you can add events to it.</p>}
      {events.map(event => (
        <div key={event.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderTop: '1px solid #eee' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{event.name}</div>
            <div style={{ fontSize: 11, color: '#777' }}>{when(event)}</div>
          </div>
          <button disabled={!projectId || added.has(event.id)} onClick={() => onAdd(event, projectId, intensity)}
            style={{ ...btnStyle, background: added.has(event.id) ? '#ddd' : '#2a5cb8', color: added.has(event.id) ? '#666' : '#fff', whiteSpace: 'nowrap' }}>
            {added.has(event.id) ? 'Added' : 'Add to project'}
          </button>
        </div>
      ))}
      <div style={{ textAlign: 'right', marginTop: 18 }}>
        <button onClick={onClose} style={{ ...btnStyle, background: '#f0f0f0', color: '#555' }}>Close</button>
      </div>
    </Modal>
  );
}

// The private link never leaves this computer. It is kept as soon as it is used, before any events load.
const LINK = 'planner-calendar-link';
const savedLink = {
  get() { try { return localStorage.getItem(LINK) || ''; } catch { return ''; } },
  set(link) { try { if (link) localStorage.setItem(LINK, link); else localStorage.removeItem(LINK); } catch { /* it can be pasted again */ } },
};

export function CalendarModal({ calendar, onChange, onClose }) {
  const [link, setLink] = useState(() => savedLink.get() || calendar?.link || '');
  const [status, setStatus] = useState('');
  const [pickFile, setPickFile] = useState(false); // the browser has to download the file
  const file = useRef(null);
  const linkBox = useRef(null);
  const [showLink, setShowLink] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);
  const good = calendarLink(link);

  function load(text) {
    let read;
    try {
      read = readCalendar(text);
    } catch {
      return setStatus('That is not an Outlook calendar file. Choose the .ics file you downloaded.');
    }
    if (!read.events.length) return setStatus(`That file has no events between ${read.from} and ${read.to}. Nothing was changed.`);
    onChange({ events: read.events, loadedAt: Date.now(), showRepeating: calendar?.showRepeating || false });
    setPickFile(false);
    const weekly = read.events.filter(e => e.repeating).length;
    setStatus(read.named
      ? `Loaded ${read.events.length} events. ${weekly} are weekly or daily repeats, which can be shown or hidden.`
      : 'Loaded, but this file has no event names, only words like "Busy". In Outlook, publish with "Can view all details" and use the new link.');
  }

  // Outlook may refuse a direct read from a web page. The browser download always remains.
  async function getLatest() {
    savedLink.set(good);
    setPickFile(false);
    setStatus('Asking Outlook for your calendar');
    try {
      const reply = await fetch(good, { credentials: 'omit', signal: AbortSignal.timeout(20000) });
      if (!reply.ok) throw new Error();
      const text = await reply.text();
      if (alive.current) load(text);
    } catch {
      if (!alive.current) return;
      store.openLink(good);
      setStatus('');
      setPickFile(true);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(good);
      setStatus('Link copied. Paste it into your web browser.');
    } catch {
      // No clipboard here: show the link, selected, so Command C works.
      setShowLink(true);
      requestAnimationFrame(() => { linkBox.current?.focus(); linkBox.current?.select(); });
      setStatus('The link is selected above. Press Command C to copy it, then paste it into your web browser.');
    }
  }

  async function remove() {
    if (!await askConfirm('Remove your Outlook events and link from the planner? Your projects stay.')) return;
    onChange(null);
    savedLink.set('');
    notify('Outlook events removed.');
    onClose();
  }

  return (
    <Modal title="Outlook Calendar" width={520} onClose={onClose}>
      <p style={{ margin: '0 0 8px' }}>The planner only reads your calendar. Events and this link stay on this computer.</p>
      <label style={labelStyle}>Your published calendar link (ICS)
        <input ref={linkBox} type={showLink ? 'text' : 'password'} autoComplete="off" value={link} onChange={e => setLink(e.target.value)} style={{ ...inputStyle, textTransform: 'none' }} placeholder="Paste the link that ends in .ics" />
      </label>
      {link && !good && <p style={{ color: '#b3261e', margin: '4px 0' }}>This is not an Outlook link that ends in .ics. Outlook gives two links; use the one marked ICS.</p>}
      {pickFile && (
        <div role="alert" style={{ marginTop: 14, padding: '12px 14px', background: '#eaf1fc', border: '1px solid #2a5cb8', borderRadius: 8 }}>
          <strong>Two more steps</strong>
          <div>Outlook does not let the planner read the link directly, so your web browser has to download the file.</div>
          <ol style={{ margin: '8px 0 0', paddingLeft: 20 }}>
            <li>Click <b>Copy link</b>, paste it into the address bar of your browser and press Return. It saves a file ending in <b>.ics</b>, usually in Downloads.</li>
            <li>Come back here, click <b>Choose file</b> and pick that file.</li>
          </ol>
          <div style={{ marginTop: 8, color: '#555' }}>The planner also asked your browser to open the link. It may be behind this window with the file already saved.</div>
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        {pickFile
          ? <button disabled={!good} onClick={copyLink} style={{ ...btnStyle, background: '#2a5cb8', color: '#fff' }}>Copy link</button>
          : <button disabled={!good} onClick={getLatest} style={{ ...btnStyle, background: good ? '#2a5cb8' : '#ccc', color: '#fff' }}>Get latest events</button>}
        <button onClick={() => file.current.click()} style={{ ...btnStyle, background: pickFile ? '#2a5cb8' : '#e4e2dc', color: pickFile ? '#fff' : '#333' }}>Choose file</button>
        <input ref={file} type="file" accept=".ics,text/calendar" hidden onChange={async e => {
          const [chosen] = e.target.files;
          e.target.value = '';
          if (chosen) load(await chosen.text());
        }} />
      </div>
      <p role="status" style={{ minHeight: 40, margin: '14px 0' }}>{status}</p>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        {calendar && <button onClick={remove} style={{ ...btnStyle, background: '#fee', color: '#c44', marginRight: 'auto' }}>Remove events</button>}
        <button onClick={onClose} style={{ ...btnStyle, background: '#f0f0f0', color: '#555' }}>Close</button>
      </div>
    </Modal>
  );
}
