// January to December on one screen: deadlines, and anything longer than a day.
import React, { useLayoutEffect, useRef, useState } from 'react';
import { MONTHS, formatDate, getTaskColor } from './shared.js';
import { isMultiDay, labelWidth, MARK } from './calendar.jsx';

const NAME = 52;
const DAY_ROW = 14;
const BAR = 15;
const MONTH_EDGE = DAY_ROW + 4;

function gather(projects, isTaskVisible, events) {
  const items = [];
  const taken = new Set();
  for (const project of projects) {
    for (const task of project.tasks) {
      const deadline = task.intensity >= 3;
      if (!isTaskVisible(task, project.id) || !(deadline || isMultiDay(task))) continue;
      if (task.eventId) taken.add(task.eventId);
      items.push({
        key: task.id, name: task.name, detail: `${project.name}: ${task.name}`, start: task.start, end: task.end,
        rank: deadline ? 0 : 1, color: getTaskColor(project.colorIndex, task.intensity), task, project,
      });
    }
  }
  for (const event of events) {
    if (!isMultiDay(event) || taken.has(event.id)) continue;
    items.push({
      key: event.id, name: event.name, detail: `Outlook: ${event.name}`, start: event.start, end: event.end,
      rank: 1, color: { bg: '#dbe3ee', text: '#1f2a38', border: '#4a5a70' }, event,
    });
  }
  return items.sort((a, b) => a.rank - b.rank || a.start.localeCompare(b.start) || b.end.localeCompare(a.end));
}

function placeMonth(items, year, month, dayWidth, laneCount) {
  const days = new Date(year, month + 1, 0).getDate();
  const first = formatDate(new Date(year, month, 1));
  const last = formatDate(new Date(year, month, days));
  const lanes = [];
  const bars = [];
  const missed = [];
  for (const item of items) {
    if (item.end < first || item.start > last) continue;
    const from = item.start < first ? 1 : Number(item.start.slice(8));
    const to = item.end > last ? days : Number(item.end.slice(8));
    const natural = (to - from + 1) * dayWidth;
    const text = labelWidth(item.name, 5.6);
    // A name that does not fit in its bar goes after it, or before it near the end of the month.
    const inside = natural >= text;
    const bar = item.start === item.end && !inside ? MARK : natural;
    const width = inside ? natural : bar + text;
    const x = (from - 1) * dayWidth;
    const before = !inside && x + width > 31 * dayWidth;
    const left = before ? x + bar - width : x;
    let lane = 0;
    while (lane < laneCount && (lanes[lane] || []).some(s => left < s.right && left + width > s.left)) lane++;
    if (lane >= laneCount) { missed.push(item); continue; }
    (lanes[lane] ||= []).push({ left, right: left + width });
    bars.push({ item, lane, left, width, mark: x - left, bar, textLeft: inside || before ? 0 : bar });
  }
  return { days, bars, missed, lanes: lanes.length };
}

// Splits the screen between the months: one line each, then more for the busy ones.
function shareLanes(needs, room) {
  const lanes = needs.map(() => 1);
  let left = room - lanes.length;
  while (left > 0) {
    const short = lanes.map((_, m) => m).filter(m => lanes[m] < needs[m]);
    if (!short.length) break;
    for (const m of short.slice(0, left)) lanes[m]++;
    left -= short.length;
  }
  return lanes;
}

export function YearView({ year, onYear, today, projects, isTaskVisible, events, onTask, onEvent, onDay }) {
  const box = useRef(null);
  const [size, setSize] = useState({ width: 1200, height: 720 });
  useLayoutEffect(() => {
    const measure = () => setSize({ width: box.current.clientWidth, height: box.current.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const items = gather(projects, isTaskVisible, events);
  const dayWidth = (size.width - NAME - 1) / 31;
  const needs = MONTHS.map((_, month) => placeMonth(items, year, month, dayWidth, 99).lanes);
  const laneCounts = shareLanes(needs, Math.floor((size.height - 12 * MONTH_EDGE) / BAR));
  const used = laneCounts.reduce((sum, n) => sum + MONTH_EDGE + n * BAR, 0);
  const padding = Math.max(0, Math.floor((size.height - used) / 12));
  const now = formatDate(today);
  const arrow = { border: 0, background: 'none', fontSize: 16, cursor: 'pointer', padding: '4px 12px' };

  return (
    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', background: '#fff' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, height: 38, flexShrink: 0, padding: '0 8px', borderBottom: '1px solid #ddd' }}>
        <button aria-label="Previous year" onClick={() => onYear(year - 1)} style={arrow}>◀</button>
        <strong style={{ fontSize: 16 }}>{year}</strong>
        <button aria-label="Next year" onClick={() => onYear(year + 1)} style={arrow}>▶</button>
        <span style={{ fontSize: 11, color: '#777', marginLeft: 8 }}>Deadlines and anything longer than a day. Click a month or day to open it on the timeline.</span>
      </div>
      <div ref={box} style={{ flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' }}>
        {MONTHS.map((name, month) => {
          const { days, bars, missed } = placeMonth(items, year, month, dayWidth, laneCounts[month]);
          return (
            <div key={name} className="year-month" style={{ position: 'relative', height: MONTH_EDGE + laneCounts[month] * BAR + padding, boxSizing: 'border-box', borderBottom: '1px solid #ccc', overflow: 'hidden' }}>
              <button onClick={() => onDay(new Date(year, month, 1))} style={{ position: 'absolute', left: 0, top: 0, width: NAME, height: '100%', border: 0, borderRight: '1px solid #ccc', background: '#f8f9fa', font: 'inherit', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                {name}
                {missed.length > 0 && <span title={missed.map(i => i.detail).join('\n')} style={{ display: 'block', fontSize: 9, fontWeight: 600, color: '#b3261e' }}>+{missed.length}</span>}
              </button>
              {Array.from({ length: days }, (_, d) => {
                const date = new Date(year, month, d + 1);
                const weekend = date.getDay() % 6 === 0;
                const isToday = formatDate(date) === now;
                return (
                  <div key={d} onClick={() => onDay(date)} style={{ position: 'absolute', left: NAME + d * dayWidth, top: 0, width: dayWidth, height: '100%', boxSizing: 'border-box', borderRight: '1px solid #eee', background: isToday ? 'rgba(231,76,60,.18)' : weekend ? 'rgba(0,0,0,.04)' : 'transparent', fontSize: 9, lineHeight: `${DAY_ROW}px`, paddingLeft: 3, color: isToday ? '#e74c3c' : weekend ? '#c88' : '#888', fontWeight: isToday ? 700 : 400, cursor: 'pointer' }}>{d + 1}</div>
                );
              })}
              {bars.map(({ item, lane, left, width, mark, bar, textLeft }) => (
                <div key={item.key} className="year-item" title={`${item.detail}\n${isMultiDay(item) ? `${item.start} to ${item.end}` : item.start}`}
                  onClick={() => (item.task ? onTask(item.task, item.project) : onEvent(item.event))}
                  style={{ position: 'absolute', left: NAME + left, top: DAY_ROW + lane * BAR, width: width - 1, height: BAR - 2, cursor: 'pointer' }}>
                  <div style={{ position: 'absolute', left: mark, top: 0, bottom: 0, width: bar - 1, background: item.color.bg, border: `1px solid ${item.color.border}`, borderRadius: 3, boxSizing: 'border-box' }} />
                  <div style={{ position: 'relative', marginLeft: textLeft, padding: '0 4px', fontSize: 10, lineHeight: `${BAR - 2}px`, color: bar >= width ? item.color.text : '#1a1a1a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.name}</div>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
