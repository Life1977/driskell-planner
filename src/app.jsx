import React from 'react';
import { createRoot } from 'react-dom/client';
import { store, notify, askConfirm, askText, defaultAssignee } from './bridge.js';
import {
  PROJECT_COLORS, INTENSITY_LABELS, MONTHS, DAYS, labelStyle, inputStyle, btnStyle,
  getTaskColor, parseDate, formatDate, daysBetween, addDays, uid,
} from './shared.js';
import { CalendarLeft, CalendarLanes, CalendarModal, EventModal, layoutCalendar } from './calendar.jsx';
import { YearView } from './year.jsx';
const { useState, useRef, useEffect, useMemo } = React;

function LegendDot({ colorIndex, intensity }) {
  const col = getTaskColor(colorIndex, intensity);
  return (
    <span style={{
      display:"inline-block", width:14, height:14, borderRadius:3,
      background: col.bg, border:`1.5px solid ${col.border}`, marginRight:6, verticalAlign:"middle"
    }}/>
  );
}

function IntensitySelector({ value, colorIndex, onChange }) {
  return (
    <div style={{ display:"flex", gap:4 }}>
      {[1,2,3,4].map(i => {
        const col = getTaskColor(colorIndex, i);
        const active = value === i;
        return (
          <button key={i} onClick={() => onChange(i)} style={{
            width:28, height:28, border: active ? `2px solid ${col.border}` : "1.5px solid #ccc",
            borderRadius:5, background: col.bg, color: col.text, fontSize:11, fontWeight:active?700:400,
            cursor:"pointer", padding:0, display:"flex", alignItems:"center", justifyContent:"center",
            boxShadow: active ? `0 0 0 2px ${col.border}44` : "none", transition:"all .15s"
          }}>
            {i}
          </button>
        );
      })}
    </div>
  );
}

function TaskModal({ task, project, projects, onSave, onDelete, onClose, onMoveToProject }) {
  const [form, setForm] = useState({ ...task });
  const [moveToProjectId, setMoveToProjectId] = useState(project.id);
  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  function handleSave() {
    // Check if we need to move the task to a different project
    if (moveToProjectId !== project.id && task.id) {
      onMoveToProject(task.id, project.id, moveToProjectId);
      onClose();
    } else {
      onSave(form);
    }
  }

  return (
    <div style={{
      position:"fixed", inset:0, background:"rgba(0,0,0,.45)", zIndex:1000,
      display:"flex", alignItems:"center", justifyContent:"center"
    }} onClick={onClose}>
      <div style={{
        background:"#fff", borderRadius:12, padding:28, width:420, maxWidth:"90vw",
        boxShadow:"0 20px 60px rgba(0,0,0,.3)"
      }} onClick={e => e.stopPropagation()}>
        <h3 style={{ margin:"0 0 20px", fontSize:17, fontFamily:"'SF Pro Text', -apple-system, sans-serif", color:"#1a1a1a" }}>
          {task.id ? "Edit Task" : "New Task"}
        </h3>

        <label style={labelStyle}>Task Name</label>
        <input value={form.name} onChange={e => set("name", e.target.value)} style={inputStyle} placeholder="e.g. Grant Writing" />

        <label style={labelStyle}>Assignee</label>
        <input value={form.assignee} onChange={e => set("assignee", e.target.value)} style={inputStyle} placeholder="e.g. Your name" />

        {task.id && (
          <>
            <label style={labelStyle}>Project</label>
            <select 
              value={moveToProjectId} 
              onChange={e => setMoveToProjectId(e.target.value)} 
              style={inputStyle}
            >
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </>
        )}

        <div style={{ display:"flex", gap:12 }}>
          <div style={{ flex:1 }}>
            <label style={labelStyle}>Start Date</label>
            <input type="date" value={form.start} onChange={e => set("start", e.target.value)} style={inputStyle} />
          </div>
          <div style={{ flex:1 }}>
            <label style={labelStyle}>End Date</label>
            <input type="date" value={form.end} onChange={e => set("end", e.target.value)} style={inputStyle} />
          </div>
        </div>

        <label style={labelStyle}>
          Intensity <span style={{ color:"#888", fontWeight:400 }}>— {INTENSITY_LABELS[form.intensity]}</span>
        </label>
        <IntensitySelector value={form.intensity} colorIndex={project.colorIndex} onChange={v => set("intensity", v)} />

        <div style={{ marginTop:16, display:"flex", alignItems:"center", gap:8 }}>
          <input 
            type="checkbox" 
            checked={form.completed || false} 
            onChange={e => set("completed", e.target.checked)}
            style={{ width:16, height:16, cursor:"pointer" }}
            id="task-completed"
          />
          <label htmlFor="task-completed" style={{ fontSize:12, fontWeight:500, color:"#555", cursor:"pointer", margin:0 }}>
            Mark as completed
          </label>
        </div>

        <div style={{ display:"flex", gap:8, marginTop:24, justifyContent:"flex-end" }}>
          {task.id && <button onClick={() => onDelete(task.id)} style={{ ...btnStyle, background:"#fee", color:"#c44", marginRight:"auto" }}>Delete</button>}
          <button onClick={onClose} style={{ ...btnStyle, background:"#f0f0f0", color:"#555" }}>Cancel</button>
          <button onClick={handleSave} style={{ ...btnStyle, background:"#2a5cb8", color:"#fff" }}>Save</button>
        </div>
      </div>
    </div>
  );
}

function ProjectModal({ project, onSave, onDelete, onClose }) {
  const [form, setForm] = useState({ ...project });
  return (
    <div style={{
      position:"fixed", inset:0, background:"rgba(0,0,0,.45)", zIndex:1000,
      display:"flex", alignItems:"center", justifyContent:"center"
    }} onClick={onClose}>
      <div style={{
        background:"#fff", borderRadius:12, padding:28, width:380, maxWidth:"90vw",
        boxShadow:"0 20px 60px rgba(0,0,0,.3)"
      }} onClick={e => e.stopPropagation()}>
        <h3 style={{ margin:"0 0 20px", fontSize:17, fontFamily:"'SF Pro Text', -apple-system, sans-serif", color:"#1a1a1a" }}>
          {project.id ? "Edit Project" : "New Project"}
        </h3>
        <label style={labelStyle}>Project Name</label>
        <input value={form.name} onChange={e => setForm(p => ({...p, name: e.target.value}))} style={inputStyle} placeholder="e.g. R13 Grant" />

        <label style={labelStyle}>Project Color</label>
        <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
          {PROJECT_COLORS.map((c, i) => (
            <button key={i} onClick={() => setForm(p => ({...p, colorIndex: i}))} style={{
              width:32, height:32, borderRadius:50, border: form.colorIndex === i ? "3px solid #333" : "2px solid #ccc",
              background: `rgb(${c.base[0]},${c.base[1]},${c.base[2]})`, cursor:"pointer", padding:0,
              boxShadow: form.colorIndex === i ? "0 0 0 2px white inset" : "none"
            }} title={c.name} />
          ))}
        </div>

        <div style={{ display:"flex", gap:8, marginTop:24, justifyContent:"flex-end" }}>
          {project.id && <button onClick={() => onDelete(project.id)} style={{ ...btnStyle, background:"#fee", color:"#c44", marginRight:"auto" }}>Delete Project</button>}
          <button onClick={onClose} style={{ ...btnStyle, background:"#f0f0f0", color:"#555" }}>Cancel</button>
          <button onClick={() => onSave(form)} style={{ ...btnStyle, background:"#2a5cb8", color:"#fff" }}>Save</button>
        </div>
      </div>
    </div>
  );
}

function DeadlineBuilderModal({ project, onSave, onClose }) {
  const [deadline, setDeadline] = useState(formatDate(addDays(new Date(), 60)));
  const [phases, setPhases] = useState([
    { id: uid(), name: "", offsetAmount: 1, offsetUnit: "weeks", intensity: 2, duration: 1 }
  ]);

  function addPhase() {
    setPhases(p => [...p, { id: uid(), name: "", offsetAmount: 1, offsetUnit: "weeks", intensity: 2, duration: 1 }]);
  }

  function updatePhase(id, updates) {
    setPhases(p => p.map(ph => ph.id === id ? { ...ph, ...updates } : ph));
  }

  function removePhase(id) {
    setPhases(p => p.filter(ph => ph.id !== id));
  }

  function calculateDate(offsetAmount, offsetUnit) {
    const deadlineDate = parseDate(deadline);
    const days = offsetUnit === "days" ? offsetAmount : offsetAmount * 7;
    return addDays(deadlineDate, -days);
  }

  function generateTasks() {
    const tasks = phases.map(phase => {
      const startDate = calculateDate(phase.offsetAmount + (phase.duration - 1), phase.offsetUnit);
      const endDate = calculateDate(phase.offsetAmount, phase.offsetUnit);
      return {
        id: uid(),
        name: phase.name || "Untitled Task",
        assignee: defaultAssignee(),
        start: formatDate(startDate),
        end: formatDate(endDate),
        intensity: phase.intensity
      };
    });

    tasks.push({
      id: uid(),
      name: "Deadline",
      assignee: defaultAssignee(),
      start: deadline,
      end: deadline,
      intensity: 4
    });

    onSave(tasks);
  }

  return (
    <div style={{
      position:"fixed", inset:0, background:"rgba(0,0,0,.5)", zIndex:1001,
      display:"flex", alignItems:"center", justifyContent:"center"
    }} onClick={onClose}>
      <div style={{
        background:"#fff", borderRadius:12, padding:28, width:600, maxWidth:"90vw",
        maxHeight:"85vh", display:"flex", flexDirection:"column",
        boxShadow:"0 20px 60px rgba(0,0,0,.3)"
      }} onClick={e => e.stopPropagation()}>
        <h3 style={{ margin:"0 0 8px", fontSize:17, fontFamily:"'SF Pro Text', -apple-system, sans-serif", color:"#1a1a1a" }}>
          📅 Plan from Deadline: {project.name}
        </h3>
        <p style={{ margin:"0 0 20px", fontSize:12, color:"#666" }}>
          Set your final deadline, then add tasks that work backwards from it.
        </p>

        <div style={{ background:"#f8f9fa", padding:16, borderRadius:8, marginBottom:16 }}>
          <label style={{ ...labelStyle, marginTop:0 }}>Final Deadline</label>
          <input
            type="date"
            value={deadline}
            onChange={e => setDeadline(e.target.value)}
            style={{ ...inputStyle, marginTop:0 }}
          />
        </div>

        <div style={{ flex:1, overflowY:"auto", marginBottom:16 }}>
          {phases.map((phase, idx) => {
            const calculatedStart = calculateDate(phase.offsetAmount + (phase.duration - 1), phase.offsetUnit);
            const calculatedEnd = calculateDate(phase.offsetAmount, phase.offsetUnit);
            return (
              <div key={phase.id} style={{
                background:"#f8f9fa", padding:14, borderRadius:8, marginBottom:12
              }}>
                <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10 }}>
                  <span style={{ fontSize:12, fontWeight:600, color:"#666" }}>Phase {idx + 1}</span>
                  <button
                    onClick={() => removePhase(phase.id)}
                    style={{ background:"none", border:"none", color:"#c44", cursor:"pointer", fontSize:16 }}
                  >×</button>
                </div>

                <label style={{ ...labelStyle, marginTop:0 }}>Task Name</label>
                <input
                  value={phase.name}
                  onChange={e => updatePhase(phase.id, { name: e.target.value })}
                  style={{ ...inputStyle, marginTop:0 }}
                  placeholder="e.g. Internal Review"
                />

                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:12, marginTop:10 }}>
                  <div>
                    <label style={{ ...labelStyle, marginTop:0 }}>Offset</label>
                    <input
                      type="number"
                      min="0"
                      value={phase.offsetAmount}
                      onChange={e => updatePhase(phase.id, { offsetAmount: parseInt(e.target.value) || 0 })}
                      style={{ ...inputStyle, marginTop:0 }}
                    />
                  </div>
                  <div>
                    <label style={{ ...labelStyle, marginTop:0 }}>Unit</label>
                    <select
                      value={phase.offsetUnit}
                      onChange={e => updatePhase(phase.id, { offsetUnit: e.target.value })}
                      style={{ ...inputStyle, marginTop:0 }}
                    >
                      <option value="days">Days</option>
                      <option value="weeks">Weeks</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ ...labelStyle, marginTop:0 }}>Duration</label>
                    <input
                      type="number"
                      min="1"
                      value={phase.duration}
                      onChange={e => updatePhase(phase.id, { duration: parseInt(e.target.value) || 1 })}
                      style={{ ...inputStyle, marginTop:0 }}
                    />
                  </div>
                </div>

                <div style={{ marginTop:10 }}>
                  <label style={{ ...labelStyle, marginTop:0 }}>Intensity</label>
                  <IntensitySelector
                    value={phase.intensity}
                    colorIndex={project.colorIndex}
                    onChange={v => updatePhase(phase.id, { intensity: v })}
                  />
                </div>

                <div style={{ marginTop:10, fontSize:11, color:"#666", fontStyle:"italic" }}>
                  → {formatDate(calculatedStart)} to {formatDate(calculatedEnd)}
                  {phase.duration > 1 && ` (${phase.duration} ${phase.offsetUnit})`}
                </div>
              </div>
            );
          })}

          <button
            onClick={addPhase}
            style={{
              ...btnStyle, background:"#f0f0f0", color:"#555", width:"100%",
              display:"flex", alignItems:"center", justifyContent:"center", gap:6
            }}
          >
            <span style={{ fontSize:16 }}>+</span> Add Phase
          </button>
        </div>

        <div style={{ borderTop:"1px solid #eee", paddingTop:16 }}>
          <div style={{ fontSize:11, color:"#666", marginBottom:12 }}>
            Will create {phases.length + 1} tasks ending on {deadline}
          </div>
          <div style={{ display:"flex", gap:8, justifyContent:"flex-end" }}>
            <button onClick={onClose} style={{ ...btnStyle, background:"#f0f0f0", color:"#555" }}>
              Cancel
            </button>
            <button onClick={generateTasks} style={{ ...btnStyle, background:"#28a745", color:"#fff" }}>
              Create Tasks
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function GanttApp() {
  const [projects, setProjects] = useState([]);
  const [collapsed, setCollapsed] = useState({});
  const [viewMode, setViewMode] = useState({}); // 'active' or 'all' per project
  const [taskModal, setTaskModal] = useState(null);
  const [projectModal, setProjectModal] = useState(null);
  const [deadlineBuilderModal, setDeadlineBuilderModal] = useState(null);
  const [viewStart, setViewStart] = useState(new Date(2026, 0, 26));
  const [zoom, setZoom] = useState(28);
  const [draggedProject, setDraggedProject] = useState(null);
  const [dragOverProject, setDragOverProject] = useState(null);
  const [draggedTask, setDraggedTask] = useState(null); // {projectId, taskId}
  const ganttRef = useRef(null);
  const [year, setYear] = useState(null); // a number while the year view is open
  const scrollTarget = useRef(null); // day to show when the timeline comes back from the year view
  const [calendar, setCalendar] = useState(null); // {events, loadedAt, link, showRepeating}, kept on this computer
  const [calendarOpen, setCalendarOpen] = useState(true);
  const [calendarModal, setCalendarModal] = useState(false);
  const [eventModal, setEventModal] = useState(null); // events of one click
  const [currentDate, setCurrentDate] = useState(new Date());
  const today = currentDate;
  today.setHours(0, 0, 0, 0); // Reset to midnight for date comparison

  // Decision Console state
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [consoleInputs, setConsoleInputs] = useState([]); // {id, text, source, timestamp, selectedProject, done}
  const [consoleInput, setConsoleInput] = useState('');

  // Load saved data once, then save every change. Nothing is saved until the load has finished.
  const [loaded, setLoaded] = useState(false);
  useEffect(() => store.onData(doc => {
    setProjects(doc.projects);
    setConsoleInputs(doc.inputs.map(input => ({ ...input, timestamp: new Date(input.timestamp) })));
    setLoaded(true);
  }), []);
  useEffect(() => store.onCalendar(setCalendar), []);

  function updateCalendar(next) {
    setCalendar(next);
    store.saveCalendar(next);
  }

  function addEventToProject(event, projectId, intensity) {
    const task = {
      id: uid(), name: event.name, assignee: defaultAssignee(),
      start: event.start, end: event.end, intensity, eventId: event.id,
    };
    setProjects(ps => ps.map(p => p.id === projectId ? { ...p, tasks: [...p.tasks, task] } : p));
    notify(`Added "${event.name}" to ${projects.find(p => p.id === projectId).name}.`);
  }

  const skipSave = useRef(true);
  useEffect(() => {
    if (!loaded) return;
    if (skipSave.current) { skipSave.current = false; return; }
    store.save({ projects, inputs: consoleInputs });
  }, [projects, consoleInputs, loaded]);

  // Update current date every minute for real-time tracking
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentDate(new Date());
    }, 60000); // Update every 60 seconds

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (ganttRef.current) {
      const dayOffset = daysBetween(viewStart, scrollTarget.current || today);
      scrollTarget.current = null;
      ganttRef.current.scrollLeft = dayOffset * zoom - 100;
    }
  }, [projects, year]);

  function saveTask(projectId, task) {
    setProjects(ps => ps.map(p => {
      if (p.id !== projectId) return p;
      if (task.id) {
        return { ...p, tasks: p.tasks.map(t => t.id === task.id ? task : t) };
      } else {
        return { ...p, tasks: [...p.tasks, { ...task, id: uid() }] };
      }
    }));
    
    // If this task came from console, remove the input
    if (taskModal?.fromConsole) {
      removeConsoleInput(taskModal.fromConsole);
    }
    
    setTaskModal(null);
  }

  function deleteTask(projectId, taskId) {
    setProjects(ps => ps.map(p => p.id === projectId ? { ...p, tasks: p.tasks.filter(t => t.id !== taskId) } : p));
    setTaskModal(null);
  }

  function saveProject(proj) {
    if (proj.id) {
      setProjects(ps => ps.map(p => p.id === proj.id ? { ...p, name: proj.name, colorIndex: proj.colorIndex } : p));
    } else {
      setProjects(ps => [...ps, { ...proj, id: uid(), tasks: [] }]);
    }
    setProjectModal(null);
  }

  async function deleteProject(projectId) {
    if (await askConfirm('Are you sure you want to delete this project and all its tasks?')) {
      setProjects(ps => ps.filter(p => p.id !== projectId));
      setProjectModal(null);
    }
  }

  function toggleCollapse(pid) {
    setCollapsed(c => ({ ...c, [pid]: !c[pid] }));
  }

  function toggleViewMode(projectId) {
    setViewMode(vm => ({ ...vm, [projectId]: vm[projectId] === 'all' ? 'active' : 'all' }));
  }

  function toggleTaskComplete(projectId, taskId) {
    setProjects(ps => ps.map(p => 
      p.id === projectId 
        ? { ...p, tasks: p.tasks.map(t => t.id === taskId ? { ...t, completed: !t.completed } : t) }
        : p
    ));
  }

  function isTaskVisible(task, projectId) {
    const mode = viewMode[projectId] || 'active';
    const completed = task.completed || false;
    return mode === 'all' || !completed;
  }

  function isTaskOld(task) {
    const endDate = parseDate(task.end);
    const daysSinceEnd = daysBetween(endDate, today);
    return daysSinceEnd > 30;
  }

  function getActiveCount(tasks) {
    return tasks.filter(t => !t.completed).length;
  }

  function getCompletedCount(tasks) {
    return tasks.filter(t => t.completed).length;
  }

  // Console functions
  function addConsoleInput(text, source = 'manual') {
    const input = {
      id: uid(),
      text,
      source,
      timestamp: new Date(),
      selectedProject: '', // Empty until user selects
      done: false
    };
    setConsoleInputs(prev => [...prev, input]);
    setConsoleInput('');
  }

  function removeConsoleInput(id) {
    setConsoleInputs(prev => prev.filter(i => i.id !== id));
  }

  function toggleConsoleInputDone(id) {
    setConsoleInputs(prev => prev.map(i => 
      i.id === id ? { ...i, done: !i.done } : i
    ));
  }

  function updateConsoleInputProject(inputId, projectId) {
    setConsoleInputs(prev => prev.map(i => 
      i.id === inputId ? { ...i, selectedProject: projectId } : i
    ));
  }

  async function addInputAsTask(input) {
    if (!input.selectedProject) {
      notify('Please select a project first');
      return;
    }

    if (input.selectedProject === 'CREATE_NEW') {
      // Create new project with this task
      const newProjectName = await askText('Enter new project name:', input.text);
      if (!newProjectName) return;

      const newProject = {
        id: uid(),
        name: newProjectName,
        colorIndex: projects.length % 6,
        tasks: [{
          id: uid(),
          name: input.text,
          assignee: defaultAssignee(),
          start: formatDate(today),
          end: formatDate(today),
          intensity: 2,
          completed: false
        }]
      };
      
      setProjects(prev => [...prev, newProject]);
      removeConsoleInput(input.id);
      return;
    }

    // Add to existing project - open task modal
    const targetProject = projects.find(p => p.id === input.selectedProject);
    if (!targetProject) return;

    setTaskModal({
      task: {
        id: "",
        name: input.text,
        assignee: defaultAssignee(),
        start: formatDate(today),
        end: formatDate(today),
        intensity: 2,
        completed: false
      },
      project: targetProject,
      fromConsole: input.id // Track which console input this came from
    });
  }



  function handleDragStart(e, projectId) {
    setDraggedProject(projectId);
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragOver(e, projectId) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (projectId) setDragOverProject(projectId);
  }

  function handleDrop(e, targetProjectId) {
    e.preventDefault();
    if (!draggedProject || draggedProject === targetProjectId) {
      setDragOverProject(null);
      return;
    }

    const draggedIdx = projects.findIndex(p => p.id === draggedProject);
    const targetIdx = projects.findIndex(p => p.id === targetProjectId);

    const newProjects = [...projects];
    const [removed] = newProjects.splice(draggedIdx, 1);
    newProjects.splice(targetIdx, 0, removed);

    setProjects(newProjects);
    setDraggedProject(null);
    setDragOverProject(null);
  }

  function handleDragEnd() {
    setDraggedProject(null);
    setDraggedTask(null);
    setDragOverProject(null);
  }

  function moveProjectUp(projectId) {
    const idx = projects.findIndex(p => p.id === projectId);
    if (idx <= 0) return; // Already at top
    const newProjects = [...projects];
    [newProjects[idx - 1], newProjects[idx]] = [newProjects[idx], newProjects[idx - 1]];
    setProjects(newProjects);
  }

  function moveProjectDown(projectId) {
    const idx = projects.findIndex(p => p.id === projectId);
    if (idx >= projects.length - 1) return; // Already at bottom
    const newProjects = [...projects];
    [newProjects[idx], newProjects[idx + 1]] = [newProjects[idx + 1], newProjects[idx]];
    setProjects(newProjects);
  }

  function moveTaskToProject(taskId, fromProjectId, toProjectId) {
    if (fromProjectId === toProjectId) return;
    
    let taskToMove = null;
    const newProjects = projects.map(p => {
      if (p.id === fromProjectId) {
        const task = p.tasks.find(t => t.id === taskId);
        if (task) taskToMove = task;
        return { ...p, tasks: p.tasks.filter(t => t.id !== taskId) };
      }
      return p;
    });

    if (!taskToMove) return;

    setProjects(newProjects.map(p => {
      if (p.id === toProjectId) {
        return { ...p, tasks: [...p.tasks, taskToMove] };
      }
      return p;
    }));
  }

  function handleTaskDragStart(e, projectId, taskId) {
    setDraggedTask({ projectId, taskId });
    e.stopPropagation();
  }

  function handleTaskDrop(e, projectId, targetTaskId) {
    e.preventDefault();
    e.stopPropagation();
    
    if (!draggedTask || draggedTask.projectId !== projectId) return;
    
    setProjects(ps => ps.map(p => {
      if (p.id !== projectId) return p;
      
      const tasks = [...p.tasks];
      const draggedIndex = tasks.findIndex(t => t.id === draggedTask.taskId);
      const targetIndex = tasks.findIndex(t => t.id === targetTaskId);
      
      if (draggedIndex === -1 || targetIndex === -1) return p;
      
      const [removed] = tasks.splice(draggedIndex, 1);
      tasks.splice(targetIndex, 0, removed);
      
      return { ...p, tasks };
    }));
    
    setDraggedTask(null);
  }

  function handleDeadlineBuilderSave(projectId, tasks) {
    setProjects(ps => ps.map(p => {
      if (p.id !== projectId) return p;
      return { ...p, tasks: [...p.tasks, ...tasks] };
    }));
    setDeadlineBuilderModal(null);
  }

  const totalDays = 1000; // ~2.7 years of timeline
  const endDate = addDays(viewStart, totalDays);

  const shownEvents = useMemo(
    () => calendar ? calendar.events.filter(e => calendar.showRepeating || !e.repeating) : [],
    [calendar],
  );
  const calendarLayout = useMemo(
    () => layoutCalendar(shownEvents, viewStart, totalDays, zoom),
    [shownEvents, viewStart, zoom],
  );

  function renderMonthHeaders() {
    const headers = [];
    let current = new Date(viewStart);
    while (current < endDate) {
      const monthStart = new Date(current.getFullYear(), current.getMonth(), 1);
      const monthEnd = new Date(current.getFullYear(), current.getMonth() + 1, 1);
      const visStart = current > monthStart ? current : monthStart;
      const visEnd = monthEnd < endDate ? monthEnd : endDate;
      const left = daysBetween(viewStart, visStart) * zoom;
      const width = daysBetween(visStart, visEnd) * zoom;
      headers.push(
        <div key={current.toISOString()} style={{
          position:"absolute", left, width, top:0, height:24,
          borderRight:"1px solid #e0e0e0", display:"flex", alignItems:"center", paddingLeft:6,
          fontSize:11, fontWeight:600, color:"#555", letterSpacing:.5, textTransform:"uppercase",
          fontFamily:"'SF Pro Text', -apple-system, sans-serif"
        }}>
          {MONTHS[visStart.getMonth()]} {visStart.getFullYear()}
        </div>
      );
      current = new Date(visEnd);
    }
    return headers;
  }

  function renderWeekHeaders() {
    const headers = [];
    for (let i = 0; i < totalDays; i++) {
      const d = addDays(viewStart, i);
      if (d.getDay() === 0 || i === 0) {
        const left = i * zoom;
        headers.push(
          <div key={i} style={{
            position:"absolute", left, top:24, height:20, width: zoom * 7,
            borderRight:"1px solid #eee", display:"flex", alignItems:"center", paddingLeft:4,
            fontSize:10, color:"#999"
          }}>
            W{Math.ceil((daysBetween(new Date(d.getFullYear(),0,1), d)+1)/7)}
          </div>
        );
      }
    }
    return headers;
  }

  function renderDayHeaders() {
    const headers = [];
    for (let i = 0; i < totalDays; i++) {
      const d = addDays(viewStart, i);
      const dayOfWeek = DAYS[d.getDay()];
      const dayOfMonth = d.getDate();
      const isWeekend = d.getDay() === 0 || d.getDay() === 6;
      const left = i * zoom;
      headers.push(
        <div key={i} style={{
          position:"absolute", left, top:44, height:20, width: zoom,
          borderRight:"1px solid #f0f0f0", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
          fontSize:9, fontWeight:500, color: isWeekend ? "#c88" : "#666",
          background: isWeekend ? "rgba(200,100,100,.05)" : "transparent", lineHeight:1
        }}>
          <div style={{ fontSize:10, fontWeight:600 }}>{dayOfMonth}</div>
          <div style={{ fontSize:8, marginTop:1 }}>{dayOfWeek}</div>
        </div>
      );
    }
    return headers;
  }

  const todayLeft = daysBetween(viewStart, today) * zoom;

  return (
    <>
      <style>{`
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
      `}</style>
      <div style={{
        height:"100vh", display:"flex", flexDirection:"column", fontFamily:"'SF Pro Text', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif",
        background:"#f7f6f3", color:"#1a1a1a", overflow:"hidden", userSelect:"none"
      }}>
      <div style={{
        background:"#0a0a0a", color:"#fff", padding:"10px 20px", display:"flex",
        alignItems:"center", justifyContent:"space-between", flexShrink:0,
        boxShadow:"0 2px 8px rgba(0,0,0,.3)"
      }}>
        <div style={{ display:"flex", alignItems:"center", gap:12 }}>
          <button 
            onClick={() => setConsoleOpen(!consoleOpen)}
            style={{
              background: consoleOpen ? "#3a7bd5" : "#555",
              color:"#fff",
              border:"none",
              borderRadius:5,
              padding:"5px 12px",
              cursor:"pointer",
              fontSize:11,
              fontWeight:600,
              transition:"background .2s"
            }}
            title="Decision Console"
          >
            {consoleOpen ? '✕ Console' : '☰ Console'}
          </button>
          <span style={{ fontSize:18, fontWeight:700, letterSpacing:-.5 }}>⏱️ Driskell Planner</span>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <button onClick={() => setCalendarModal(true)} style={{
            background:"#555", color:"#fff", border:"none", borderRadius:5,
            padding:"5px 14px", cursor:"pointer", fontSize:11, fontWeight:600
          }}>📅 Outlook Calendar</button>
          <span style={{ fontSize:11, color:"#aaa", marginLeft:8 }}>Zoom:</span>
          <button onClick={() => setYear(today.getFullYear())} style={{
            background: year ? "#3a7bd5" : "#1a1a1a", color:"#fff", border:"none",
            borderRadius:4, padding:"4px 8px", cursor:"pointer", fontSize:11
          }}>Year</button>
          {[20,28,36,48].map(z => (
            <button key={z} onClick={() => { setZoom(z); setYear(null); }} style={{
              background: !year && zoom === z ? "#3a7bd5" : "#1a1a1a", color:"#fff", border:"none",
              borderRadius:4, padding:"4px 8px", cursor:"pointer", fontSize:11
            }}>{z === 20 ? "1M" : z === 28 ? "2W" : z === 36 ? "1W" : "3D"}</button>
          ))}
          <button onClick={() => setProjectModal({ name:"", colorIndex: 0 })} style={{
            background:"#3a7bd5", color:"#fff", border:"none", borderRadius:5,
            padding:"5px 14px", cursor:"pointer", fontSize:12, fontWeight:600, marginLeft:12
          }}>+ Project</button>
        </div>
      </div>

      <div style={{ display:"flex", flex:1, overflow:"hidden" }}>
        {/* Decision Console */}
        {consoleOpen && (
          <div style={{
            width:300,
            flexShrink:0,
            display:"flex",
            flexDirection:"column",
            background:"#f7f6f3",
            borderRight:"2px solid #ddd",
            overflow:"hidden"
          }}>
            <div style={{
              padding:"16px 16px 12px",
              borderBottom:"1px solid #e0e0e0",
              background:"#fff"
            }}>
              <h3 style={{
                margin:0,
                fontSize:14,
                fontWeight:700,
                color:"#1a1a1a",
                letterSpacing:-.3
              }}>Decision Console</h3>
            </div>

            <div style={{ flex:1, overflowY:"auto", padding:"16px", display:"flex", flexDirection:"column", gap:16 }}>
              {/* Quick Add Input */}
              <div>
                <label style={{ display:"block", fontSize:11, fontWeight:600, color:"#666", marginBottom:6, textTransform:"uppercase", letterSpacing:.5 }}>
                  Quick Add
                </label>
                <input
                  type="text"
                  value={consoleInput}
                  onChange={(e) => setConsoleInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && consoleInput.trim()) {
                      addConsoleInput(consoleInput.trim());
                    }
                  }}
                  placeholder="Type or paste task..."
                  style={{
                    width:"100%",
                    padding:"10px 12px",
                    border:"1px solid #ddd",
                    borderRadius:6,
                    fontSize:13,
                    fontFamily:"inherit",
                    boxSizing:"border-box",
                    outline:"none",
                    background:"#fff",
                    transition:"border-color .2s"
                  }}
                  onFocus={(e) => e.target.style.borderColor="#3a7bd5"}
                  onBlur={(e) => e.target.style.borderColor="#ddd"}
                />
                <div style={{ fontSize:10, color:"#888", marginTop:4 }}>Press Enter to add</div>
              </div>

              {/* Inputs Queue */}
              {consoleInputs.length > 0 && (
                <div>
                  <label style={{ display:"block", fontSize:11, fontWeight:600, color:"#666", marginBottom:8, textTransform:"uppercase", letterSpacing:.5 }}>
                    Inputs ({consoleInputs.length})
                  </label>
                  <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
                    {consoleInputs.map(input => (
                      <div key={input.id} style={{
                        background: input.done ? "#f8f9fa" : "#fff",
                        border:"1px solid #e0e0e0",
                        borderRadius:6,
                        padding:"12px",
                        fontSize:12,
                        opacity: input.done ? 0.6 : 1,
                        transition:"opacity .2s"
                      }}>
                        <div style={{ display:"flex", alignItems:"flex-start", gap:8, marginBottom:6 }}>
                          <input
                            type="checkbox"
                            checked={input.done || false}
                            onChange={() => toggleConsoleInputDone(input.id)}
                            style={{
                              marginTop:2,
                              cursor:"pointer",
                              width:16,
                              height:16,
                              flexShrink:0
                            }}
                          />
                          <div style={{ 
                            fontWeight:600, 
                            flex:1,
                            textDecoration: input.done ? 'line-through' : 'none',
                            color: input.done ? '#999' : '#333'
                          }}>
                            {input.text}
                          </div>
                        </div>
                        <div style={{ fontSize:10, color:"#888", marginBottom:10, marginLeft:24 }}>
                          {input.source === 'manual' ? '✏️ Manual' : input.source === 'calendar' ? '📅 Calendar' : '📧 Email'}
                          {' · '}
                          {Math.floor((new Date() - input.timestamp) / 60000)}m ago
                        </div>
                        
                        {!input.done && (
                          <>
                            <label style={{ display:"block", fontSize:10, fontWeight:600, color:"#666", marginBottom:4, marginLeft:24 }}>
                              Add to Gantt:
                            </label>
                            <select
                              value={input.selectedProject}
                              onChange={(e) => updateConsoleInputProject(input.id, e.target.value)}
                              style={{
                                width:"calc(100% - 24px)",
                                padding:"8px 10px",
                                border:"1px solid #ddd",
                                borderRadius:4,
                                fontSize:12,
                                fontFamily:"inherit",
                                marginBottom:8,
                                marginLeft:24,
                                background:"#fff",
                                cursor:"pointer"
                              }}
                            >
                              <option value="">Select Project...</option>
                              {projects.map(p => (
                                <option key={p.id} value={p.id}>→ {p.name}</option>
                              ))}
                              <option value="CREATE_NEW">+ Create New Project</option>
                            </select>

                            <div style={{ display:"flex", gap:6, marginLeft:24 }}>
                              <button
                                onClick={() => addInputAsTask(input)}
                                disabled={!input.selectedProject}
                                style={{
                                  flex:1,
                                  background: input.selectedProject ? "#28a745" : "#ccc",
                                  color:"#fff",
                                  border:"none",
                                  borderRadius:4,
                                  padding:"8px 12px",
                                  fontSize:11,
                                  fontWeight:600,
                                  cursor: input.selectedProject ? "pointer" : "not-allowed"
                                }}
                              >
                                Add to Gantt
                              </button>
                            </div>
                          </>
                        )}

                        <button
                          onClick={() => removeConsoleInput(input.id)}
                          style={{
                            background:"none",
                            border:"none",
                            color:"#dc3545",
                            fontSize:10,
                            cursor:"pointer",
                            marginTop:8,
                            marginLeft:24,
                            textDecoration:"underline"
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {consoleInputs.length === 0 && (
                <div style={{
                  textAlign:"center",
                  padding:"40px 20px",
                  color:"#999",
                  fontSize:12
                }}>
                  <div style={{ fontSize:32, marginBottom:12 }}>📝</div>
                  <div>Add tasks to get started</div>
                  <div style={{ fontSize:10, marginTop:6 }}>Type above and press Enter</div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Gantt Chart - Unified Scroll Container */}
        {/* CRITICAL: This structure ensures perfect row alignment between left and timeline.
            DO NOT separate into independent scroll containers - that breaks alignment!
            The sticky left column and timeline must share the same scroll container. */}
        {year ? (
          <YearView
            year={year}
            onYear={setYear}
            today={today}
            projects={projects}
            isTaskVisible={isTaskVisible}
            events={shownEvents}
            onTask={(task, project) => setTaskModal({ task, project })}
            onEvent={event => setEventModal([event])}
            onDay={day => { scrollTarget.current = day; setYear(null); }}
          />
        ) : (
        <div style={{ flex:1, display:"flex", flexDirection:"column", overflow:"hidden" }}>
          {/* Header Row - Fixed at top */}
          <div style={{ display:"flex", height:64, flexShrink:0, borderBottom:"1px solid #ddd", background:"#fff" }}>
            {/* Left header spacer - MUST match left column width (300px) */}
            <div style={{ width:300, flexShrink:0, borderRight:"1px solid #ddd", background:"#f8f9fa" }} />
            
            {/* Timeline header - scrolls horizontally */}
            <div style={{ flex:1, overflow:"hidden", position:"relative" }} id="header-scroll">
              <div style={{ position:"relative", width: totalDays * zoom, height:"100%" }}>
                {/* Today column highlight in header */}
                {Array.from({ length: totalDays }, (_, i) => {
                  const d = addDays(viewStart, i);
                  const isToday = formatDate(d) === formatDate(today);
                  return isToday ? (
                    <div key={i} style={{
                      position:"absolute", left: i * zoom, top:0, width: zoom, height:"100%",
                      background:"rgba(231, 76, 60, 0.15)",
                      borderLeft:"2px solid #e74c3c",
                      borderRight:"2px solid #e74c3c",
                      pointerEvents:"none",
                      zIndex:2
                    }}/>
                  ) : null;
                })}
                {renderMonthHeaders()}
                {renderWeekHeaders()}
                {renderDayHeaders()}
              </div>
            </div>
          </div>

          {/* Body - Single scrollable container */}
          <div
            ref={ganttRef}
            id="gantt-body"
            style={{ 
              flex:1, 
              overflowX:"auto", 
              overflowY:"auto", 
              position:"relative",
              display:"flex"
            }}
            onScroll={e => {
              // Sync header horizontal scroll
              const headerEl = document.getElementById("header-scroll");
              if (headerEl) headerEl.scrollLeft = e.currentTarget.scrollLeft;
            }}
          >
            {/* Left column - Sticky (stays fixed horizontally) */}
            <div style={{
              position:"sticky",
              left:0,
              width:300,
              flexShrink:0,
              background:"#fff",
              borderRight:"1px solid #ddd",
              zIndex:100
            }}>
              {calendar && (
                <CalendarLeft
                  calendar={calendar} layout={calendarLayout} open={calendarOpen}
                  onToggle={() => setCalendarOpen(!calendarOpen)}
                  onRepeating={() => updateCalendar({ ...calendar, showRepeating: !calendar.showRepeating })}
                />
              )}
              {projects.map(project => {
                const isCollapsed = collapsed[project.id];
                const baseColor = PROJECT_COLORS[project.colorIndex % PROJECT_COLORS.length].base;
                const headerBg = `rgb(${baseColor[0]},${baseColor[1]},${baseColor[2]})`;

                return (
                  <div key={project.id} style={{ 
                    borderBottom:"1px solid #eee", 
                    background:"#fff",
                    boxShadow: dragOverProject === project.id ? "inset 0 0 0 3px rgba(42, 92, 184, 0.4)" : "none",
                    transition: "box-shadow 0.15s"
                  }}>
                    <div style={{ background: headerBg }}>
                      {/* Row 1: Main header with name and controls - HEIGHT: 38px (CRITICAL for alignment!) */}
                      <div 
                        draggable
                        onDragStart={(e) => handleDragStart(e, project.id)}
                        onDragOver={(e) => handleDragOver(e, project.id)}
                        onDrop={(e) => handleDrop(e, project.id)}
                        onDragEnd={handleDragEnd}
                        onDragLeave={() => setDragOverProject(null)}
                        style={{
                          display:"flex", alignItems:"center", padding:"0 12px",
                          height: 38,
                          background: headerBg, color:"#fff", 
                          fontSize:13, fontWeight:600, gap:8,
                          opacity: draggedProject === project.id ? 0.5 : 1,
                          cursor: "move"
                        }}>
                    <span 
                      style={{ 
                        fontSize:14, 
                        opacity:.6, 
                        cursor:"grab",
                        userSelect:"none"
                      }}
                    >⋮⋮</span>
                    <span onClick={(e) => { e.stopPropagation(); toggleCollapse(project.id); }} style={{ flex:1, display:"flex", alignItems:"center", gap:6, cursor:"pointer", minWidth:0 }}>
                      <span style={{ fontSize:10, flexShrink:0 }}>{isCollapsed ? "▶" : "▼"}</span>
                      <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{project.name}</span>
                    </span>
                    {/* Up/Down arrows for reordering */}
                    <span style={{ display:"flex", flexDirection:"column", gap:0, flexShrink:0 }}>
                      <span
                        onClick={(e) => { e.stopPropagation(); moveProjectUp(project.id); }}
                        style={{ 
                          fontSize:10, 
                          opacity: projects.findIndex(p => p.id === project.id) === 0 ? .3 : .7,
                          cursor: projects.findIndex(p => p.id === project.id) === 0 ? "not-allowed" : "pointer",
                          transition:"opacity .15s",
                          lineHeight:"8px"
                        }}
                        onMouseEnter={e => { if (projects.findIndex(p => p.id === project.id) !== 0) e.currentTarget.style.opacity=1; }}
                        onMouseLeave={e => { if (projects.findIndex(p => p.id === project.id) !== 0) e.currentTarget.style.opacity=.7; }}
                        title="Move up"
                      >▲</span>
                      <span
                        onClick={(e) => { e.stopPropagation(); moveProjectDown(project.id); }}
                        style={{ 
                          fontSize:10, 
                          opacity: projects.findIndex(p => p.id === project.id) === projects.length - 1 ? .3 : .7,
                          cursor: projects.findIndex(p => p.id === project.id) === projects.length - 1 ? "not-allowed" : "pointer",
                          transition:"opacity .15s",
                          lineHeight:"8px"
                        }}
                        onMouseEnter={e => { if (projects.findIndex(p => p.id === project.id) !== projects.length - 1) e.currentTarget.style.opacity=1; }}
                        onMouseLeave={e => { if (projects.findIndex(p => p.id === project.id) !== projects.length - 1) e.currentTarget.style.opacity=.7; }}
                        title="Move down"
                      >▼</span>
                    </span>
                    <span
                      onClick={(e) => { e.stopPropagation(); setProjectModal(project); }}
                      style={{ fontSize:14, opacity:.7, cursor:"pointer", transition:"opacity .15s", flexShrink:0 }}
                      onMouseEnter={e => e.currentTarget.style.opacity=1}
                      onMouseLeave={e => e.currentTarget.style.opacity=.7}
                      title="Project settings"
                    >⚙</span>
                  </div>

                  {/* Row 2: Counts, view toggle, and action buttons - HEIGHT: 26px (CRITICAL for alignment!) */}
                  <div style={{
                    display:"flex", alignItems:"center", padding:"0 12px 0 38px", gap:8,
                    height: 26,
                    background: `rgba(0,0,0,0.15)`, fontSize:10
                  }}>
                    <span style={{ opacity:.85, flexShrink:0 }}>
                      {getActiveCount(project.tasks)} active{getCompletedCount(project.tasks) > 0 && `, ${getCompletedCount(project.tasks)} done`}
                    </span>
                    <span
                      onClick={(e) => { e.stopPropagation(); toggleViewMode(project.id); }}
                      style={{ 
                        fontSize:10, 
                        opacity:.7, 
                        cursor:"pointer", 
                        padding:"2px 6px",
                        borderRadius:3,
                        background:"rgba(255,255,255,0.15)",
                        transition:"opacity .15s",
                        flexShrink:0
                      }}
                      onMouseEnter={e => e.currentTarget.style.opacity=1}
                      onMouseLeave={e => e.currentTarget.style.opacity=.7}
                      title="Toggle completed tasks"
                    >{viewMode[project.id] === 'all' ? '👁 All' : '👁 Active'}</span>
                    <div style={{ flex:1 }}></div>
                    <button
                      onClick={(e) => { e.stopPropagation(); setTaskModal({ task: { id:"", name:"", assignee: defaultAssignee(), start: formatDate(today), end: formatDate(today), intensity: 2 }, project }); }}
                      style={{
                        background:"rgba(255,255,255,0.2)", color:"#fff", border:"none", borderRadius:4,
                        padding:"2px 6px", cursor:"pointer", fontSize:9, fontWeight:600,
                        transition:"background .15s", flexShrink:0
                      }}
                      onMouseEnter={e => e.currentTarget.style.background="rgba(255,255,255,0.3)"}
                      onMouseLeave={e => e.currentTarget.style.background="rgba(255,255,255,0.2)"}
                      title="Add task"
                    >+ Task</button>
                    <span
                      onClick={(e) => { e.stopPropagation(); setDeadlineBuilderModal(project); }}
                      style={{ fontSize:13, opacity:.7, cursor:"pointer", transition:"opacity .15s", flexShrink:0 }}
                      onMouseEnter={e => e.currentTarget.style.opacity=1}
                      onMouseLeave={e => e.currentTarget.style.opacity=.7}
                      title="Plan from deadline"
                    >📅</span>
                  </div>
                </div>

                {!isCollapsed && (
                  <div>
                    {project.tasks.filter(task => isTaskVisible(task, project.id)).map(task => {
                      const col = getTaskColor(project.colorIndex, task.intensity);
                      const isSingleDay = task.start === task.end;
                      const completed = task.completed || false;
                      const isOld = isTaskOld(task);
                      const opacity = completed || isOld ? 0.4 : 1;
                      const textDecoration = completed ? 'line-through' : 'none';
                      
                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={(e) => handleTaskDragStart(e, project.id, task.id)}
                          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                          onDrop={(e) => handleTaskDrop(e, project.id, task.id)}
                          onDragEnd={handleDragEnd}
                          style={{
                            display:"flex", alignItems:"center", padding:"0 12px 0 20px",
                            height: 38,
                            gap:8, cursor: draggedTask?.taskId === task.id ? "grabbing" : "grab", 
                            borderBottom:"1px solid #f0f0f0",
                            transition:"background .12s, opacity .2s",
                            opacity: draggedTask?.taskId === task.id ? 0.5 : opacity
                          }}
                          onMouseEnter={e => e.currentTarget.style.background="#f5f7ff"}
                          onMouseLeave={e => e.currentTarget.style.background="transparent"}
                        >
                          <input
                            type="checkbox"
                            checked={completed}
                            onChange={(e) => { e.stopPropagation(); toggleTaskComplete(project.id, task.id); }}
                            onClick={(e) => e.stopPropagation()}
                            style={{ width:14, height:14, cursor:"pointer", flexShrink:0 }}
                          />
                          <span style={{
                            display:"inline-flex", alignItems:"center", justifyContent:"center",
                            width:16, height:16, flexShrink:0,
                            background: col.bg, border:`1.5px solid ${col.border}`, borderRadius: isSingleDay ? 3 : 3,
                            transform: isSingleDay ? "rotate(45deg)" : "none"
                          }}/>
                          <div style={{ flex:1, minWidth:0 }} onClick={() => setTaskModal({ task, project })}>
                            <div style={{ fontSize:12, fontWeight:500, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", textDecoration }}>
                              {task.name}
                            </div>
                            <div style={{ fontSize:10, color:"#888", marginTop:1 }}>
                              {isSingleDay ? task.start : `${task.start} → ${task.end}`}
                              {task.assignee && <span style={{ marginLeft:6 }}>· {task.assignee}</span>}
                            </div>
                          </div>
                          <span style={{ fontSize:9, color: col.text, background: col.bg, border:`1px solid ${col.border}`, borderRadius:3, padding:"1px 5px", flexShrink:0 }}>
                            {INTENSITY_LABELS[task.intensity]}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

            {/* Timeline column - Scrolls both directions */}
            <div style={{ position:"relative", width: totalDays * zoom, minHeight:"100%" }}>
              {/* Grid background */}
              <div style={{ position:"absolute", left:0, top:0, right:0, minHeight:"calc(100% + 500px)", height:"calc(100% + 500px)", pointerEvents:"none" }}>
                {/* Render grid lines for ALL days in timeline */}
                {Array.from({ length: totalDays }, (_, i) => {
                  const d = addDays(viewStart, i);
                  const isWeekend = d.getDay() === 0 || d.getDay() === 6;
                  const isSunday = d.getDay() === 0;
                  const isToday = formatDate(d) === formatDate(today);
                  return (
                    <div key={i} style={{
                      position:"absolute", left: i * zoom, top:0, width: zoom, height:"100%",
                      background: isToday ? "rgba(231, 76, 60, 0.15)" : isWeekend ? "rgba(0,0,0,.035)" : "transparent",
                      borderLeft: isToday ? "2px solid #e74c3c" : "none",
                      borderRight: isToday ? "2px solid #e74c3c" : isSunday ? "2px solid #bbb" : "1px solid #e0e0e0",
                      pointerEvents:"none",
                      zIndex: isToday ? 10 : 1
                    }}>
                      {isToday && (
                        <div style={{
                          position:"absolute", top:-1, left:4, background:"#e74c3c", color:"#fff",
                          fontSize:9, fontWeight:700, padding:"2px 6px", borderRadius:"3px",
                          whiteSpace:"nowrap"
                        }}>TODAY</div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Projects timeline */}
              <div style={{ position:"relative", width: totalDays * zoom, minHeight:"100%" }}>
                {calendar && (
                  <CalendarLanes layout={calendarLayout} open={calendarOpen} onEvents={setEventModal} />
                )}
                {projects.map(project => {
                  const isCollapsed = collapsed[project.id];
                  const baseColor = PROJECT_COLORS[project.colorIndex % PROJECT_COLORS.length].base;
                  const headerBg = `rgb(${baseColor[0]},${baseColor[1]},${baseColor[2]})`;
                  const rowHeight = 38;

                  return (
                    <div 
                      key={project.id} 
                      style={{ 
                        position:"relative", 
                        borderBottom:"1px solid #eee",
                        boxShadow: dragOverProject === project.id ? "inset 0 0 0 3px rgba(42, 92, 184, 0.4)" : "none",
                        transition: "box-shadow 0.15s"
                      }}
                      onDragOver={(e) => handleDragOver(e, project.id)}
                      onDrop={(e) => handleDrop(e, project.id)}
                      onDragLeave={() => setDragOverProject(null)}
                    >
                      {/* Project header - exactly 64px tall (38px + 26px) */}
                      <div style={{ position:"relative", height:64 }}>
                        <div style={{ position:"absolute", left:0, top:0, width:"100%", height:64, background: headerBg }}>
                          {/* Row 1: Main header (38px) - MUST match left column row 1 height exactly! */}
                          <div style={{
                            height: 38,
                            background: headerBg,
                            opacity: draggedProject === project.id ? 0.5 : 1
                          }}></div>

                          {/* Row 2: Counts row (26px) - MUST match left column row 2 height exactly! */}
                          <div style={{
                            height: 26,
                            background: `rgba(0,0,0,0.15)`,
                            borderBottom:"1px solid #ddd",
                            opacity: draggedProject === project.id ? 0.5 : 1
                          }}></div>
                        </div>
                      </div>

                      {!isCollapsed && project.tasks.filter(task => isTaskVisible(task, project.id)).map((task, idx) => {
                        const completed = task.completed || false;
                        const isOld = isTaskOld(task);
                        const taskOpacity = completed || isOld ? 0.3 : 0.85;
                        const start = parseDate(task.start);
                        const end = parseDate(task.end);
                        const left = daysBetween(viewStart, start) * zoom;
                        const duration = daysBetween(start, end) + 1;
                        const isSingleDay = task.start === task.end;
                        const col = getTaskColor(project.colorIndex, task.intensity);

                        return (
                          <div key={task.id} style={{
                            position:"relative", height: rowHeight,
                            borderBottom:"1px solid #eee",
                            background: idx % 2 === 0 ? "#fff" : "#fafafa"
                          }}>
                            {isSingleDay ? (
                              <div style={{ position:"absolute", top: 0, left: left + zoom/2 - 7, width: 14, height:"100%", display:"flex", alignItems:"center", zIndex:10 }}>
                                <div
                                  onClick={() => setTaskModal({ task, project })}
                                  title={`${task.name}\n${task.start}`}
                                  style={{
                                    width: 14, height: 14, background: col.bg, border:`2px solid ${col.border}`,
                                    borderRadius:3, transform:"rotate(45deg)", cursor:"pointer",
                                    boxShadow:"0 2px 6px rgba(0,0,0,.2)", transition:"transform .15s, box-shadow .15s"
                                  }}
                                  onMouseEnter={e => { e.currentTarget.style.transform="rotate(45deg) scale(1.3)"; e.currentTarget.style.boxShadow="0 4px 12px rgba(0,0,0,.3)"; }}
                                  onMouseLeave={e => { e.currentTarget.style.transform="rotate(45deg) scale(1)"; e.currentTarget.style.boxShadow="0 2px 6px rgba(0,0,0,.2)"; }}
                                />
                              </div>
                            ) : (
                              <div style={{ position:"absolute", top: 0, left, width: duration * zoom, height:"100%", display:"flex", alignItems:"center", justifyContent:"flex-start", zIndex:20, pointerEvents:"none" }}>
                                <div
                                  onClick={() => setTaskModal({ task, project })}
                                  title={`${task.name}\n${task.start} → ${task.end}`}
                                  style={{
                                    width:"100%", minHeight: 24, background: col.bg, border:`1.5px solid ${col.border}`,
                                    borderRadius:4, cursor:"pointer", display:"flex", alignItems:"center", padding:"2px 6px",
                                    overflow:"hidden",
                                    fontSize:10, fontWeight:500, color: col.text, fontFamily:"'SF Pro Text', -apple-system, sans-serif",
                                    boxShadow:"0 2px 6px rgba(0,0,0,.2)", transition:"filter .15s, box-shadow .15s, opacity .15s",
                                    opacity: taskOpacity, boxSizing:"border-box", pointerEvents:"auto"
                                  }}
                                  onMouseEnter={e => { e.currentTarget.style.filter="brightness(1.08)"; e.currentTarget.style.boxShadow="0 4px 12px rgba(0,0,0,.3)"; e.currentTarget.style.opacity="1"; }}
                                  onMouseLeave={e => { e.currentTarget.style.filter="brightness(1)"; e.currentTarget.style.boxShadow="0 2px 6px rgba(0,0,0,.2)"; e.currentTarget.style.opacity=taskOpacity; }}
                                >
                                  {task.name}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        )}
      </div>

      {calendarModal && (
        <CalendarModal calendar={calendar} onChange={updateCalendar} onClose={() => setCalendarModal(false)} />
      )}
      {eventModal && (
        <EventModal events={eventModal} projects={projects} onAdd={addEventToProject} onClose={() => setEventModal(null)} />
      )}
      {taskModal && (
        <TaskModal
          task={taskModal.task}
          project={taskModal.project}
          projects={projects}
          onSave={form => saveTask(taskModal.project.id, form)}
          onDelete={id => deleteTask(taskModal.project.id, id)}
          onMoveToProject={moveTaskToProject}
          onClose={() => setTaskModal(null)}
        />
      )}
      {projectModal && (
        <ProjectModal
          project={projectModal}
          onSave={proj => saveProject(proj)}
          onDelete={deleteProject}
          onClose={() => setProjectModal(null)}
        />
      )}
      {deadlineBuilderModal && (
        <DeadlineBuilderModal
          project={deadlineBuilderModal}
          onSave={tasks => handleDeadlineBuilderSave(deadlineBuilderModal.id, tasks)}
          onClose={() => setDeadlineBuilderModal(null)}
        />
      )}
      <div style={{
        background:"#fff", borderTop:"1px solid #eee", padding:"6px 20px",
        display:"flex", alignItems:"center", gap:20, flexShrink:0, fontSize:11, color:"#666"
      }}>
        <span style={{ fontWeight:600, color:"#444" }}>Intensity:</span>
        {[1,2,3,4].map(i => (
          <span key={i} style={{ display:"flex", alignItems:"center", gap:4 }}>
            <LegendDot colorIndex={0} intensity={i} />
            {INTENSITY_LABELS[i]}
          </span>
        ))}
        <span style={{ marginLeft:"auto", display:"flex", alignItems:"center", gap:6 }}>
          <span style={{ width:12, height:3, background:"#e74c3c", borderRadius:2, display:"inline-block" }}/>
          Today
        </span>
      </div>
    </div>
    </>
  );
}

createRoot(document.getElementById('root')).render(<GanttApp />);
