// Colors, dates and styles shared by the timeline, the calendar row and the year view.
// --- COLOR PALETTE FOR PROJECTS ---
export const PROJECT_COLORS = [
  { name: "Rose",    base: [200, 60, 60] },
  { name: "Amber",   base: [210, 140, 40] },
  { name: "Emerald", base: [40, 160, 100] },
  { name: "Sky",     base: [40, 130, 200] },
  { name: "Violet", base: [120, 60, 190] },
  { name: "Teal",    base: [30, 160, 160] },
];

export const INTENSITY_LABELS = { 1: "Prep", 2: "Working", 3: "Internal Deadline", 4: "Due Date" };

export function getTaskColor(colorIndex, intensity) {
  const c = PROJECT_COLORS[colorIndex % PROJECT_COLORS.length].base;
  const shifts = [
    [0.18, 0.82],
    [0.35, 0.65],
    [0.55, 0.45],
    [0.75, 0.25],
  ];
  const [bgMix, _] = shifts[intensity - 1];
  const bg = c.map(v => Math.round(v * bgMix + 255 * (1 - bgMix)));
  const text = intensity >= 3 ? [255, 255, 255] : [40, 40, 40];
  return {
    bg: `rgb(${bg[0]},${bg[1]},${bg[2]})`,
    text: `rgb(${text[0]},${text[1]},${text[2]})`,
    border: `rgb(${c[0]},${c[1]},${c[2]})`,
  };
}

export function parseDate(s) { 
  const [y,m,d] = s.split("-").map(Number);
  return new Date(y, m-1, d);
}
export function formatDate(d) {
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function daysBetween(a, b) {
  return Math.round((b - a) / 86400000);
}
export function addDays(d, n) {
  const r = new Date(d); r.setDate(r.getDate() + n); return r;
}
export function uid() { return "id_" + Math.random().toString(36).slice(2,10); }

export const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
export const DAYS = ["Su","Mo","Tu","We","Th","Fr","Sa"];

export const labelStyle = { display:"block", fontSize:11, fontWeight:600, color:"#555", marginBottom:4, marginTop:14, textTransform:"uppercase", letterSpacing:.5 };
export const inputStyle = { width:"100%", padding:"8px 10px", border:"1px solid #ddd", borderRadius:6, fontSize:13, fontFamily:"inherit", boxSizing:"border-box", outline:"none" };
export const btnStyle = { border:"none", borderRadius:6, padding:"7px 16px", fontSize:12, fontWeight:600, cursor:"pointer", fontFamily:"inherit" };
