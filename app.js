'use strict';
/* ============================================================
   APOGEE — Personal Productivity Workspace (Upgraded v1.1)
   Vanilla JS SPA — no build step, fully static, localStorage-backed
   ============================================================ */

/* ---------------------------------------------------------
   0. Constants & helpers
   --------------------------------------------------------- */
const STORE_KEY = 'apogee_workspace_v1.1';
const PRIORITIES = [
  { id:'low',      label:'Low',      color:'#4ade80' },
  { id:'medium',   label:'Medium',   color:'#5ce1e6' },
  { id:'high',     label:'High',     color:'#ffb454' },
  { id:'critical', label:'Critical', color:'#ff5468' },
];
const STATUSES = [
  { id:'todo',       label:'Backlog',     color:'#8891a3' },
  { id:'inprogress', label:'In Progress', color:'#5ce1e6' },
  { id:'review',     label:'Review',      color:'#ffb454' },
  { id:'done',        label:'Done',        color:'#4ade80' },
];
const PROJECT_PALETTE = ['#5ce1e6','#ff6b9d','#ffb454','#4ade80','#c084fc','#60a5fa'];

const $  = (sel, el=document) => el.querySelector(sel);
const $$ = (sel, el=document) => Array.from(el.querySelectorAll(sel));

// DOM Selector Cache Registry for optimal performance
const $cache = {};
const cache$ = (sel) => {
  if (!$cache[sel]) $cache[sel] = $(sel);
  return $cache[sel];
};
const cache$$ = (sel) => {
  if (!$cache[sel]) $cache[sel] = $$(sel);
  return $cache[sel];
};

const uid = () => Math.random().toString(36).slice(2,10) + Date.now().toString(36).slice(-4);
const pad2 = n => String(n).padStart(2,'0');
const todayISO = () => new Date().toISOString().slice(0,10);
const fmtDate = iso => {
  if(!iso) return '—';
  const d = new Date(iso+'T00:00:00');
  return d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
};
const daysBetween = (aISO,bISO) => {
  const a = new Date(aISO+'T00:00:00'), b = new Date(bISO+'T00:00:00');
  return Math.round((b-a)/86400000);
};
const priorityOf = id => PRIORITIES.find(p=>p.id===id) || PRIORITIES[1];
const statusOf = id => STATUSES.find(s=>s.id===id) || STATUSES[0];
const clamp = (n,min,max) => Math.max(min,Math.min(max,n));

// Format seconds into HH:MM:SS
const fmtSeconds = totalSec => {
  if (!totalSec) return '00:00:00';
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
};

/* ---------------------------------------------------------
   1. State
   --------------------------------------------------------- */
let state = null;
let activeTaskTimerId = null; // Currently tracked task ID
let activeTaskInterval = null;

function seedState(){
  const today = todayISO();
  const addDays = n => { const d = new Date(); d.setDate(d.getDate()+n); return d.toISOString().slice(0,10); };
  const projects = [
    { id:'p-course',  name:'Coursework',       color:'#5ce1e6' },
    { id:'p-intern',  name:'Internship Prep',  color:'#ffb454' },
    { id:'p-side',    name:'Side Project',     color:'#4ade80' },
    { id:'p-life',    name:'Personal',         color:'#ff6b9d' },
  ];
  const tasks = [
    { id:uid(), title:'Finish DSA assignment — linked lists', notes:'Cover reversal + cycle detection.', project:'p-course', priority:'high', status:'inprogress', due:addDays(0), createdAt:addDays(-4), completedAt:null, subtasks:[{title:'Implement reverse list method', done:true}, {title:'Polish cycle Floyd detect', done:false}], timeSpentSec:3200 },
    { id:uid(), title:'Refactor resume bullet points', notes:'Tighten metrics on Steward project.', project:'p-intern', priority:'critical', status:'todo', due:addDays(1), createdAt:addDays(-2), completedAt:null, subtasks:[], timeSpentSec:0 },
    { id:uid(), title:'Apply to 5 SDE internships', notes:'', project:'p-intern', priority:'critical', status:'todo', due:addDays(2), createdAt:addDays(-1), completedAt:null, subtasks:[], timeSpentSec:120 },
    { id:uid(), title:'Push weekly commit to side project', notes:'Kanban drag-and-drop polish.', project:'p-side', priority:'medium', status:'review', due:addDays(0), createdAt:addDays(-6), completedAt:null, subtasks:[], timeSpentSec:4500 },
    { id:uid(), title:'Read chapter 4 — OS scheduling', notes:'', project:'p-course', priority:'medium', status:'todo', due:addDays(3), createdAt:addDays(-3), completedAt:null, subtasks:[], timeSpentSec:0 },
    { id:uid(), title:'Gym — leg day', notes:'', project:'p-life', priority:'low', status:'done', due:addDays(-1), createdAt:addDays(-5), completedAt:addDays(-1), subtasks:[], timeSpentSec:3600 },
    { id:uid(), title:'Mock technical interview', notes:'Arrays + recursion focus.', project:'p-intern', priority:'high', status:'todo', due:addDays(4), createdAt:addDays(-1), completedAt:null, subtasks:[], timeSpentSec:0 },
    { id:uid(), title:'Write unit tests for auth module', notes:'', project:'p-side', priority:'medium', status:'inprogress', due:addDays(2), createdAt:addDays(-2), completedAt:null, subtasks:[], timeSpentSec:2800 },
    { id:uid(), title:'Grocery run + meal prep', notes:'', project:'p-life', priority:'low', status:'todo', due:addDays(1), createdAt:addDays(-1), completedAt:null, subtasks:[], timeSpentSec:0 },
    { id:uid(), title:'Submit weather capstone report', notes:'', project:'p-course', priority:'critical', status:'done', due:addDays(-3), createdAt:addDays(-10), completedAt:addDays(-3), subtasks:[], timeSpentSec:7200 },
    { id:uid(), title:'Design system pass on dashboard', notes:'', project:'p-side', priority:'low', status:'todo', due:addDays(6), createdAt:addDays(0), completedAt:null, subtasks:[], timeSpentSec:0 },
    { id:uid(), title:'Review peer PR on GitHub', notes:'', project:'p-course', priority:'medium', status:'done', due:addDays(-2), createdAt:addDays(-6), completedAt:addDays(-2), subtasks:[], timeSpentSec:1800 },
  ];
  const goals = [
    { id:uid(), title:'Land a summer SDE internship', description:'Apply broadly, tailor resumes, and practice DSA daily.', category:'Career', target:addDays(60), progress:42, createdAt:addDays(-20) },
    { id:uid(), title:'Ship Steward v2', description:'Kanban refactor, analytics dashboard, deploy live demo.', category:'Project', target:addDays(20), progress:68, createdAt:addDays(-30) },
    { id:uid(), title:'Consistent gym routine', description:'4 sessions a week, track streak.', category:'Health', target:addDays(90), progress:25, createdAt:addDays(-14) },
    { id:uid(), title:'Finish 150 DSA problems', description:'Arrays → Graphs → DP, tracked on sheet.', category:'Learning', target:addDays(45), progress:54, createdAt:addDays(-25) },
  ];
  // synthesize completion history for the last 84 days for the heatmap/analytics
  const history = {};
  for(let i=83;i>=0;i--){
    const iso = addDays(-i);
    const base = Math.random();
    history[iso] = base > .62 ? Math.floor(Math.random()*5)+1 : (base > .3 ? Math.floor(Math.random()*2) : 0);
  }
  return {
    version:2,
    projects, tasks, goals, history,
    pomodoro:{ workMin:25, shortMin:5, longMin:15, sessionsDone:0 },
    settings:{ theme:'cosmic', firstRun:true },
  };
}

function loadState(){
  try{
    const raw = localStorage.getItem(STORE_KEY);
    if(raw){
      state = JSON.parse(raw);
      // Migrate older versions if fields are missing
      state.tasks.forEach(t => {
        if (!t.subtasks) t.subtasks = [];
        if (t.timeSpentSec === undefined) t.timeSpentSec = 0;
      });
      if (!state.settings) state.settings = {};
      if (!state.settings.theme) state.settings.theme = 'cosmic';
      return;
    }
  }catch(e){ console.warn('Failed to parse saved state', e); }
  state = seedState();
  persist();
}
function persist(){
  try{ localStorage.setItem(STORE_KEY, JSON.stringify(state)); }catch(e){ console.warn('Persist failed', e); }
}
function bumpHistory(iso, delta){
  state.history[iso] = Math.max(0, (state.history[iso]||0) + delta);
}

/* ---------------------------------------------------------
   2. Toasts
   --------------------------------------------------------- */
function toast(msg, kind='cyan'){
  const colors = { cyan:'#5ce1e6', green:'#4ade80', amber:'#ffb454', red:'#ff5468' };
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span class="toast-dot" style="background:${colors[kind]||colors.cyan};box-shadow:0 0 8px ${colors[kind]||colors.cyan}"></span><span>${msg}</span>`;
  cache$('#toastContainer').appendChild(el);
  setTimeout(()=>{ el.classList.add('out'); setTimeout(()=>el.remove(),320); }, 2600);
}

/* ---------------------------------------------------------
   3. Starfield background (optimized canvas particles)
   --------------------------------------------------------- */
function initStarfield(){
  const canvas = cache$('#starfield');
  const ctx = canvas.getContext('2d');
  let stars = [];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastTime = 0;

  function resize(){
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const count = Math.min(Math.floor((canvas.width*canvas.height)/10000), 120); // capped at 120 stars for performance
    stars = Array.from({length:count},()=>({
      x:Math.random()*canvas.width, y:Math.random()*canvas.height,
      r:Math.random()*1.1+.2, s:Math.random()*.35+.05,
      tw:Math.random()*Math.PI*2,
    }));
  }

  function frame(timestamp){
    if (!lastTime) lastTime = timestamp;
    const delta = (timestamp - lastTime) / 16.67; // Normalize to 60fps
    lastTime = timestamp;

    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle = '#dfe7f5';
    
    // Draw all stars in a single path batch to improve hardware-acceleration performance
    ctx.beginPath();
    for(const s of stars){
      const alpha = reduceMotion ? .5 : (Math.sin(timestamp/1400 + s.tw)*.35+.5);
      ctx.globalAlpha = alpha*0.65;
      ctx.moveTo(s.x, s.y);
      ctx.arc(s.x,s.y,s.r,0,Math.PI*2);
      
      if(!reduceMotion){ 
        s.y += s.s * 0.04 * delta; 
        if(s.y > canvas.height) s.y = 0; 
      }
    }
    ctx.fill();
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  }
  
  resize();
  window.addEventListener('resize', resize);
  requestAnimationFrame(frame);
}

/* ---------------------------------------------------------
   4. Boot sequence
   --------------------------------------------------------- */
function runBoot(){
  const lines = [
    ['SYS', 'loading workspace kernel'],
    ['AUTH', 'local session verified'],
    ['DATA', 'reading task manifest'],
    ['UI', 'rendering telemetry deck'],
  ];
  const box = cache$('#bootLines');
  box.innerHTML = '';
  lines.forEach((l,i)=>{
    const row = document.createElement('div');
    row.className = 'boot-line';
    row.style.animationDelay = `${i*0.18}s`;
    row.innerHTML = `<span class="tag">[${l[0]}]</span><span>${l[1]}…</span><span class="ok">OK</span>`;
    box.appendChild(row);
  });
  const totalDelay = lines.length*180 + 900;
  setTimeout(()=>{
    cache$('#bootSequence').classList.add('hidden');
    cache$('#appShell').classList.add('ready');
  }, totalDelay);
}

/* ---------------------------------------------------------
   5. Clock
   --------------------------------------------------------- */
function tickClock(){
  const now = new Date();
  cache$('#clockTime').textContent = `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
  cache$('#clockDate').textContent = now.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'}).toUpperCase();
}

/* ---------------------------------------------------------
   6. Navigation
   --------------------------------------------------------- */
const VIEWS = ['dashboard','tasks','kanban','goals','calendar','analytics'];
let currentView = 'dashboard';

function switchView(view){
  if(!VIEWS.includes(view)) return;
  currentView = view;
  $$('.view').forEach(v=>v.classList.toggle('active', v.id===`view-${view}`));
  $$('.nav-btn').forEach(b=>b.classList.toggle('active', b.dataset.view===view));
  $$('.mobile-tabbar button').forEach(b=>b.classList.toggle('active', b.dataset.view===view));
  renderView(view);
  $('main.view-container').scrollTo({top:0,behavior:'smooth'});
}
function renderView(view){
  if(view==='dashboard') renderDashboard();
  if(view==='tasks') renderTasks();
  if(view==='kanban') renderKanban();
  if(view==='goals') renderGoals();
  if(view==='calendar') renderCalendar();
  if(view==='analytics') renderAnalytics();
}

/* ---------------------------------------------------------
   7. Theme Manager
   --------------------------------------------------------- */
function applyTheme(themeName) {
  const themes = ['cosmic', 'cyberpunk', 'aurora', 'solar'];
  if (!themes.includes(themeName)) themeName = 'cosmic';
  
  themes.forEach(t => document.body.classList.toggle(`theme-${t}`, t === themeName));
  state.settings.theme = themeName;
  persist();
  
  // Set theme dots state
  cache$$('.theme-dot-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.theme === themeName);
  });
}

/* ---------------------------------------------------------
   8. Task Active Timer Tracker
   --------------------------------------------------------- */
function toggleTaskTimer(taskId) {
  const t = state.tasks.find(x => x.id === taskId);
  if (!t) return;
  
  if (activeTaskTimerId === taskId) {
    stopActiveTaskTimer();
    toast(`Timer paused: ${t.title.substring(0, 16)}…`, 'cyan');
    return;
  }
  
  if (activeTaskTimerId) {
    stopActiveTaskTimer();
  }
  
  activeTaskTimerId = taskId;
  t.timeSpentSec = t.timeSpentSec || 0;
  
  activeTaskInterval = setInterval(() => {
    t.timeSpentSec++;
    // Save to localStorage every 10 seconds for performance
    if (t.timeSpentSec % 10 === 0) persist();
    
    // Update active badges in real-time
    const badges = $$(`.time-badge[data-task-id="${taskId}"]`);
    badges.forEach(b => b.textContent = fmtSeconds(t.timeSpentSec));
  }, 1000);
  
  toast(`Timer started: ${t.title.substring(0, 16)}…`, 'green');
  renderView(currentView);
}

function stopActiveTaskTimer() {
  if (activeTaskInterval) {
    clearInterval(activeTaskInterval);
    activeTaskInterval = null;
  }
  activeTaskTimerId = null;
  persist();
  renderView(currentView);
}

/* ---------------------------------------------------------
   9. Dashboard
   --------------------------------------------------------- */
function renderDashboard(){
  const today = todayISO();
  const tasks = state.tasks;
  const dueToday = tasks.filter(t=>t.due===today);
  const doneToday = dueToday.filter(t=>t.status==='done');
  const pct = dueToday.length ? Math.round((doneToday.length/dueToday.length)*100) : (tasks.length? Math.round(tasks.filter(t=>t.status==='done').length/tasks.length*100) : 0);

  const circumference = 2*Math.PI*95;
  const offset = circumference - (pct/100)*circumference;
  const fill = cache$('#orbitFillCircle');
  fill.style.strokeDasharray = `${circumference}`;
  requestAnimationFrame(()=>{ fill.style.strokeDashoffset = offset; });
  cache$('#orbitPct').textContent = `${pct}%`;
  cache$('#orbitCaption').innerHTML = dueToday.length
    ? `<b>${doneToday.length}/${dueToday.length}</b> due-today tasks complete`
    : `No tasks due today — <b>${tasks.filter(t=>t.status==='done').length}/${tasks.length}</b> overall`;

  const inProgress = tasks.filter(t=>t.status==='inprogress').length;
  const overdue = tasks.filter(t=>t.status!=='done' && t.due < today).length;
  const completedTotal = tasks.filter(t=>t.status==='done').length;

  cache$('#statTasksToday').textContent = dueToday.length;
  cache$('#statCompleted').textContent = completedTotal;
  cache$('#statInProgress').textContent = inProgress;
  cache$('#statOverdue').textContent = overdue;

  // deadlines: next 6 upcoming (not done), sorted by due date
  const upcoming = tasks.filter(t=>t.status!=='done').sort((a,b)=>a.due<b.due?-1:1).slice(0,6);
  const dlist = cache$('#deadlineList');
  dlist.innerHTML = '';
  if(!upcoming.length){
    dlist.innerHTML = emptyStateHTML('No upcoming deadlines','Add a task to see it appear here.');
  } else {
    upcoming.forEach(t=>{
      const d = daysBetween(today, t.due);
      let badge, badgeColor;
      if(d<0){ badge='OVERDUE'; badgeColor='#ff5468'; }
      else if(d===0){ badge='TODAY'; badgeColor='#ffb454'; }
      else if(d===1){ badge='TOMORROW'; badgeColor='#5ce1e6'; }
      else { badge=`IN ${d}D`; badgeColor='#8891a3'; }
      const proj = state.projects.find(p=>p.id===t.project);
      const row = document.createElement('div');
      row.className = 'deadline-row';
      row.innerHTML = `
        <span class="deadline-dot" style="background:${priorityOf(t.priority).color}"></span>
        <span class="deadline-title">${escapeHTML(t.title)}</span>
        <span class="deadline-meta">${proj?proj.name:''}</span>
        <span class="deadline-badge" style="color:${badgeColor};background:${badgeColor}22">${badge}</span>`;
      dlist.appendChild(row);
    });
  }

  // mini goals
  const mgoals = cache$('#miniGoalsList');
  mgoals.innerHTML = '';
  if(!state.goals.length){
    mgoals.innerHTML = emptyStateHTML('No goals yet','Set a goal to track long-term progress.');
  } else {
    state.goals.slice(0,4).forEach((g,i)=>{
      const color = PROJECT_PALETTE[i % PROJECT_PALETTE.length];
      const row = document.createElement('div');
      row.className = 'mini-goal';
      row.innerHTML = `
        <div class="mini-goal-top"><span>${escapeHTML(g.title)}</span><span>${g.progress}%</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:0%;background:${color}"></div></div>`;
      mgoals.appendChild(row);
      requestAnimationFrame(()=>{ row.querySelector('.bar-fill').style.width = g.progress+'%'; });
    });
  }

  renderHeatmap();
}

function emptyStateHTML(title, sub){
  return `<div class="empty-state">
    <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 12h6M12 9v6"/></svg>
    <b>${title}</b><span>${sub}</span>
  </div>`;
}

function renderHeatmap(){
  const grid = cache$('#heatmapGrid');
  grid.innerHTML = '';
  const days = [];
  for(let i=83;i>=0;i--){
    const d = new Date(); d.setDate(d.getDate()-i);
    days.push(d.toISOString().slice(0,10));
  }
  // group into columns of 7 (weeks)
  const weeks = [];
  for(let i=0;i<days.length;i+=7) weeks.push(days.slice(i,i+7));
  weeks.forEach(week=>{
    const col = document.createElement('div');
    col.className = 'heat-col';
    week.forEach(iso=>{
      const count = state.history[iso] || 0;
      const cell = document.createElement('div');
      cell.className = 'heat-cell';
      cell.title = `${iso}: ${count} completed`;
      if(count>0){
        const alpha = clamp(0.25 + count*0.18, 0.25, 1);
        cell.style.background = `rgba(255,180,84,${alpha})`;
      }
      col.appendChild(cell);
    });
    grid.appendChild(col);
  });
}

/* ---------------------------------------------------------
   10. Tasks (list view)
   --------------------------------------------------------- */
let taskFilters = { project:'all', priority:'all', status:'all', sort:'due', search:'' };

function renderTaskToolbar(){
  const wrap = cache$('#projectChips');
  wrap.innerHTML = `<button class="chip ${taskFilters.project==='all'?'active':''}" data-project="all">All projects</button>` +
    state.projects.map(p=>`<button class="chip ${taskFilters.project===p.id?'active':''}" data-project="${p.id}" style="${taskFilters.project===p.id?`border-color:${p.color}66;color:${p.color};background:${p.color}22`:''}">${escapeHTML(p.name)}</button>`).join('');
}

function renderTasks(){
  renderTaskToolbar();
  const today = todayISO();
  let list = [...state.tasks];

  if(taskFilters.project!=='all') list = list.filter(t=>t.project===taskFilters.project);
  if(taskFilters.priority!=='all') list = list.filter(t=>t.priority===taskFilters.priority);
  if(taskFilters.status!=='all') list = list.filter(t=>t.status===taskFilters.status);
  if(taskFilters.search){
    const q = taskFilters.search.toLowerCase();
    list = list.filter(t=>t.title.toLowerCase().includes(q) || (t.notes||'').toLowerCase().includes(q));
  }

  const priRank = {critical:0,high:1,medium:2,low:3};
  if(taskFilters.sort==='due') list.sort((a,b)=> a.due<b.due?-1:a.due>b.due?1:0);
  if(taskFilters.sort==='priority') list.sort((a,b)=> priRank[a.priority]-priRank[b.priority]);
  if(taskFilters.sort==='created') list.sort((a,b)=> a.createdAt<b.createdAt?1:-1);
  if(taskFilters.sort==='alpha') list.sort((a,b)=> a.title.localeCompare(b.title));
  // incomplete first within sort
  list.sort((a,b)=> (a.status==='done')-(b.status==='done'));

  const container = cache$('#taskListContainer');
  container.innerHTML = '';
  if(!list.length){
    container.innerHTML = emptyStateHTML('No tasks match your filters', 'Try clearing filters or add a new task.');
    return;
  }
  list.forEach(t=>{
    const proj = state.projects.find(p=>p.id===t.project);
    const pr = priorityOf(t.priority);
    const d = daysBetween(today, t.due);
    const overdue = t.status!=='done' && d<0;
    
    // Subtask count string
    const subDone = t.subtasks ? t.subtasks.filter(s=>s.done).length : 0;
    const subTotal = t.subtasks ? t.subtasks.length : 0;
    const subProgressHTML = subTotal > 0 ? `<span class="mini-subtask-progress">${subDone}/${subTotal} subtasks</span>` : '';
    
    // Time tracker state
    const isTimerRunning = activeTaskTimerId === t.id;
    const timeSpentHTML = t.timeSpentSec > 0 || isTimerRunning 
      ? `<span class="time-badge" data-task-id="${t.id}">${fmtSeconds(t.timeSpentSec)}</span>` 
      : '';
    
    const row = document.createElement('div');
    row.className = `task-row ${t.status==='done'?'done':''}`;
    row.dataset.id = t.id;
    row.innerHTML = `
      <button class="task-check ${t.status==='done'?'checked':''}" data-action="toggle" aria-label="Toggle complete">
        <svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>
      </button>
      <div class="task-main">
        <div class="task-title">
          <span>${escapeHTML(t.title)}</span>
          ${timeSpentHTML}
          ${subProgressHTML}
        </div>
        <div class="task-meta">
          <span class="task-tag"><span class="priority-dot" style="background:${pr.color}"></span>${pr.label}</span>
          ${proj?`<span class="task-tag" style="color:${proj.color}">${escapeHTML(proj.name)}</span>`:''}
          <span class="task-tag" style="${overdue?'color:#ff5468':''}">${overdue?'Overdue · ':''}${fmtDate(t.due)}</span>
          <span class="task-tag">${statusOf(t.status).label}</span>
        </div>
      </div>
      <div class="task-actions">
        <button class="task-timer-btn ${isTimerRunning?'running':''}" data-action="time" title="Toggle active time tracker">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
        </button>
        <button class="icon-btn" data-action="edit" aria-label="Edit"><svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z"/></svg></button>
        <button class="icon-btn danger" data-action="delete" aria-label="Delete"><svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
      </div>`;
    container.appendChild(row);
  });
}

/* ---------------------------------------------------------
   11. Kanban
   --------------------------------------------------------- */
let dragTaskId = null;

function renderKanban(){
  const board = cache$('#kanbanBoard');
  board.innerHTML = '';
  STATUSES.forEach(s=>{
    const col = document.createElement('div');
    col.className = 'kanban-col';
    col.dataset.status = s.id;
    const items = state.tasks.filter(t=>t.status===s.id);
    col.innerHTML = `
      <div class="kanban-col-head">
        <span class="kanban-col-title"><span class="kanban-col-dot" style="background:${s.color}"></span>${s.label}</span>
        <span class="kanban-count">${items.length}</span>
      </div>
      <div class="kanban-cards" data-dropzone="${s.id}"></div>`;
    board.appendChild(col);
    const cardsWrap = col.querySelector('.kanban-cards');
    if(!items.length){
      cardsWrap.innerHTML = `<div style="text-align:center;padding:24px 4px;color:var(--text-faint);font-size:11px;font-family:var(--font-mono)">Drop tasks here</div>`;
    }
    items.forEach(t=>{
      const proj = state.projects.find(p=>p.id===t.project);
      const pr = priorityOf(t.priority);
      
      const subDone = t.subtasks ? t.subtasks.filter(s=>s.done).length : 0;
      const subTotal = t.subtasks ? t.subtasks.length : 0;
      const subProgressHTML = subTotal > 0 ? `<span class="mini-subtask-progress">${subDone}/${subTotal} subtasks</span>` : '';
      
      const isTimerRunning = activeTaskTimerId === t.id;
      const timeSpentHTML = t.timeSpentSec > 0 || isTimerRunning 
        ? `<span class="time-badge" data-task-id="${t.id}">${fmtSeconds(t.timeSpentSec)}</span>` 
        : '';
        
      const card = document.createElement('div');
      card.className = 'kanban-card';
      card.draggable = true;
      card.dataset.id = t.id;
      card.innerHTML = `
        <div class="kanban-card-top">
          <span class="kanban-card-title">${escapeHTML(t.title)}</span>
          <span class="priority-badge" style="color:${pr.color};background:${pr.color}22">${pr.label}</span>
        </div>
        <div style="display:flex;align-items:center;gap:6px;margin:2px 0 6px;">
          ${timeSpentHTML}
          ${subProgressHTML}
        </div>
        <div class="kanban-card-meta">
          ${proj?`<span class="task-tag" style="color:${proj.color}">${escapeHTML(proj.name)}</span>`:''}
          <span class="task-tag">${fmtDate(t.due)}</span>
        </div>`;
      cardsWrap.appendChild(card);
    });
  });
  bindKanbanDnD();
}

function bindKanbanDnD(){
  $$('.kanban-card').forEach(card=>{
    card.addEventListener('dragstart', e=>{
      dragTaskId = card.dataset.id;
      card.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });
    card.addEventListener('dragend', ()=>{
      card.classList.remove('dragging');
      dragTaskId = null;
      $$('.kanban-col').forEach(c=>c.classList.remove('drag-over'));
    });
    card.addEventListener('click', (e)=> {
      if (e.target.closest('.time-badge')) return; // Ignore click if timing badge
      openTaskModal(card.dataset.id);
    });
  });
  $$('.kanban-col').forEach(col=>{
    col.addEventListener('dragover', e=>{
      e.preventDefault();
      col.classList.add('drag-over');
    });
    col.addEventListener('dragleave', ()=> col.classList.remove('drag-over'));
    col.addEventListener('drop', e=>{
      e.preventDefault();
      col.classList.remove('drag-over');
      if(!dragTaskId) return;
      const newStatus = col.dataset.status;
      const t = state.tasks.find(x=>x.id===dragTaskId);
      if(t && t.status!==newStatus){
        const wasDone = t.status==='done';
        t.status = newStatus;
        if(newStatus==='done' && !wasDone){ t.completedAt = todayISO(); bumpHistory(todayISO(),1); }
        if(wasDone && newStatus!=='done'){ t.completedAt = null; }
        persist();
        renderKanban();
        renderDashboard();
        toast(`Moved to ${statusOf(newStatus).label}`,'cyan');
      }
    });
  });
}

/* ---------------------------------------------------------
   12. Goals
   --------------------------------------------------------- */
function renderGoals(){
  const grid = cache$('#goalsGrid');
  grid.innerHTML = '';
  if(!state.goals.length){
    grid.innerHTML = emptyStateHTML('No goals yet','Click "New goal" to start tracking something meaningful.');
    return;
  }
  state.goals.forEach((g,i)=>{
    const color = PROJECT_PALETTE[i % PROJECT_PALETTE.length];
    const circumference = 2*Math.PI*24;
    const offset = circumference - (g.progress/100)*circumference;
    const d = daysBetween(todayISO(), g.target);
    const card = document.createElement('div');
    card.className = 'goal-card';
    card.innerHTML = `
      <div class="goal-top">
        <div>
          <span class="goal-cat" style="color:${color};background:${color}22">${escapeHTML(g.category||'Goal')}</span>
          <div class="goal-title" style="margin-top:8px">${escapeHTML(g.title)}</div>
        </div>
        <div class="goal-progress-ring">
          <svg viewBox="0 0 56 56" style="transform:rotate(-90deg)">
            <circle cx="28" cy="28" r="24" fill="none" stroke="var(--panel-raised)" stroke-width="5"/>
            <circle cx="28" cy="28" r="24" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"
              stroke-dasharray="${circumference}" stroke-dashoffset="${offset}"/>
          </svg>
          <div class="goal-ring-num">${g.progress}%</div>
        </div>
      </div>
      <div class="goal-desc">${escapeHTML(g.description||'')}</div>
      <div class="goal-foot">
        <span>${d>=0?`${d}d left`:'Past target'}</span>
        <span style="display:flex;gap:6px">
          <button class="icon-btn" data-action="edit-goal" data-id="${g.id}" aria-label="Edit"><svg viewBox="0 0 24 24"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4 12.5-12.5z"/></svg></button>
          <button class="icon-btn danger" data-action="delete-goal" data-id="${g.id}" aria-label="Delete"><svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg></button>
        </span>
      </div>`;
    grid.appendChild(card);
  });
}

/* ---------------------------------------------------------
   13. Calendar
   --------------------------------------------------------- */
let calCursor = new Date();
calCursor.setDate(1);

function renderCalendar(){
  const year = calCursor.getFullYear(), month = calCursor.getMonth();
  cache$('#calMonthLabel').textContent = calCursor.toLocaleDateString('en-US',{month:'long',year:'numeric'});
  const grid = cache$('#calGrid');
  grid.innerHTML = '';
  ['SUN','MON','TUE','WED','THU','FRI','SAT'].forEach(w=>{
    const el = document.createElement('div'); el.className='cal-weekday'; el.textContent = w; grid.appendChild(el);
  });
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month+1, 0).getDate();
  const today = todayISO();

  for(let i=0;i<firstDay;i++){
    const el = document.createElement('div'); el.className='cal-cell empty'; grid.appendChild(el);
  }
  for(let day=1; day<=daysInMonth; day++){
    const iso = `${year}-${pad2(month+1)}-${pad2(day)}`;
    const cell = document.createElement('div');
    cell.className = `cal-cell ${iso===today?'today':''}`;
    cell.dataset.date = iso;
    const dayTasks = state.tasks.filter(t=>t.due===iso);
    let itemsHTML = dayTasks.slice(0,3).map(t=>{
      const pr = priorityOf(t.priority);
      return `<div class="cal-item" style="background:${pr.color}22;color:${pr.color}">${escapeHTML(t.title)}</div>`;
    }).join('');
    if(dayTasks.length>3) itemsHTML += `<div class="cal-more">+${dayTasks.length-3} more</div>`;
    cell.innerHTML = `<span class="cal-daynum">${day}</span>${itemsHTML}`;
    cell.addEventListener('click', ()=> openTaskModal(null, iso));
    grid.appendChild(cell);
  }
}

/* ---------------------------------------------------------
   14. Analytics
   --------------------------------------------------------- */
let charts = {};
function renderAnalytics(){
  const today = new Date();
  const days = [];
  for(let i=13;i>=0;i--){ const d=new Date(); d.setDate(d.getDate()-i); days.push(d.toISOString().slice(0,10)); }
  const completionData = days.map(iso => state.history[iso]||0);

  const priorityCounts = PRIORITIES.map(p => state.tasks.filter(t=>t.priority===p.id).length);
  const projectCounts = state.projects.map(p => state.tasks.filter(t=>t.project===p.id).length);

  const fontColor = '#8891a3';
  Chart.defaults.font.family = "'JetBrains Mono', monospace";
  Chart.defaults.color = fontColor;

  if(charts.completion) charts.completion.destroy();
  charts.completion = new Chart(cache$('#chartCompletion'), {
    type:'line',
    data:{ labels: days.map(d=>fmtDate(d)), datasets:[{
      label:'Tasks completed', data: completionData,
      borderColor:'#ffb454', backgroundColor:'rgba(255,180,84,.1)',
      fill:true, tension:.35, pointRadius:3, pointBackgroundColor:'#ffb454', borderWidth:2,
    }]},
    options:{
      responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{display:false} },
      scales:{
        x:{ grid:{ color:'rgba(255,255,255,.03)' }, ticks:{font:{size:9}} },
        y:{ grid:{ color:'rgba(255,255,255,.03)' }, beginAtZero:true, ticks:{stepSize:1,font:{size:9}} },
      }
    }
  });

  if(charts.priority) charts.priority.destroy();
  charts.priority = new Chart(cache$('#chartPriority'), {
    type:'doughnut',
    data:{ labels: PRIORITIES.map(p=>p.label), datasets:[{
      data: priorityCounts, backgroundColor: PRIORITIES.map(p=>p.color), borderWidth:0,
    }]},
    options:{ responsive:true, maintainAspectRatio:false, cutout:'68%', plugins:{ legend:{display:false} } }
  });

  if(charts.project) charts.project.destroy();
  charts.project = new Chart(cache$('#chartProject'), {
    type:'bar',
    data:{ labels: state.projects.map(p=>p.name), datasets:[{
      data: projectCounts, backgroundColor: state.projects.map(p=>p.color), borderRadius:6, maxBarThickness:28,
    }]},
    options:{
      responsive:true, maintainAspectRatio:false, indexAxis:'y',
      plugins:{ legend:{display:false} },
      scales:{
        x:{ grid:{ color:'rgba(255,255,255,.03)' }, beginAtZero:true, ticks:{stepSize:1,font:{size:9}} },
        y:{ grid:{ display:false }, ticks:{font:{size:10}} },
      }
    }
  });

  cache$('#priorityLegend').innerHTML = PRIORITIES.map(p=>`<span class="legend-item"><span class="legend-dot" style="background:${p.color}"></span>${p.label}</span>`).join('');

  // insights
  const total = state.tasks.length;
  const done = state.tasks.filter(t=>t.status==='done').length;
  const overdue = state.tasks.filter(t=>t.status!=='done' && t.due<todayISO()).length;
  const rate = total ? Math.round(done/total*100) : 0;
  const busiestProject = state.projects.map(p=>({p,n:state.tasks.filter(t=>t.project===p.id).length})).sort((a,b)=>b.n-a.n)[0];
  const last7 = days.slice(-7).reduce((s,d)=>s+(state.history[d]||0),0);
  const prev7 = days.slice(0,7).reduce((s,d)=>s+(state.history[d]||0),0);
  const trend = last7 - prev7;

  const insights = [
    { icon:'target', color:'#4ade80', title:`${rate}% completion rate`, body:`${done} of ${total} total tasks marked done.` },
    { icon:'alert', color: overdue? '#ff5468':'#4ade80', title: overdue? `${overdue} task${overdue>1?'s':''} overdue` : 'Nothing overdue', body: overdue? 'Consider re-prioritizing or rescheduling these.' : 'You\'re on top of every deadline.' },
    { icon:'trend', color: trend>=0? '#5ce1e6':'#ffb454', title:`${trend>=0?'+':''}${trend} vs last week`, body:`${last7} completions this week compared to ${prev7} last week.` },
    { icon:'folder', color: busiestProject?.p?.color || '#8891a3', title: busiestProject? `${busiestProject.p.name} is busiest` : 'No projects yet', body: busiestProject? `${busiestProject.n} tasks assigned to this project.` : 'Create a project to organize tasks.' },
  ];
  const iconPaths = {
    target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    alert:'<path d="M12 9v4M12 17h.01"/><circle cx="12" cy="12" r="9"/>',
    trend:'<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
    folder:'<path d="M3 7h6l2 2h10v10H3z"/>',
  };
  cache$('#insightList').innerHTML = insights.map(i=>`
    <div class="insight-row">
      <span class="insight-icon" style="background:${i.color}22;color:${i.color}"><svg viewBox="0 0 24 24" stroke-width="1.8">${iconPaths[i.icon]}</svg></span>
      <span class="insight-text"><b>${i.title}</b><span>${i.body}</span></span>
    </div>`).join('');
}

/* ---------------------------------------------------------
   15. Task modal (add/edit with subtasks checklist)
   --------------------------------------------------------- */
let editingTaskId = null;
let currentModalSubtasks = [];

function openTaskModal(taskId=null, presetDate=null){
  editingTaskId = taskId;
  const t = taskId ? state.tasks.find(x=>x.id===taskId) : null;
  cache$('#taskModalTitleText').textContent = t ? 'Edit task' : 'New task';
  cache$('#taskDeleteBtn').classList.toggle('hidden', !t);
  cache$('#taskTitle').value = t ? t.title : '';
  cache$('#taskNotes').value = t ? (t.notes||'') : '';
  cache$('#taskDue').value = t ? t.due : (presetDate || todayISO());
  populateProjectSelect(cache$('#taskProject'), t ? t.project : (state.projects[0]?.id||''));
  cache$('#taskStatusSelect').value = t ? t.status : 'todo';
  setPillSelection(cache$('#taskPriorityPills'), t ? t.priority : 'medium');
  
  // Load time spent display
  cache$('#taskModalTimeSpent').textContent = fmtSeconds(t ? t.timeSpentSec : 0);
  
  // Load subtasks
  currentModalSubtasks = t && t.subtasks ? JSON.parse(JSON.stringify(t.subtasks)) : [];
  renderModalSubtasks();
  cache$('#newSubtaskTitle').value = '';

  cache$('#taskModalBackdrop').classList.add('open');
  setTimeout(()=> cache$('#taskTitle').focus(), 250);
}

function closeTaskModal(){ 
  cache$('#taskModalBackdrop').classList.remove('open'); 
  editingTaskId=null; 
}

function populateProjectSelect(sel, selectedId){
  sel.innerHTML = state.projects.map(p=>`<option value="${p.id}" ${p.id===selectedId?'selected':''}>${escapeHTML(p.name)}</option>`).join('') +
    `<option value="__new">+ New project…</option>`;
}

function setPillSelection(container, value){
  $$('.pill-opt', container).forEach(el=>{
    const on = el.dataset.value===value;
    el.classList.toggle('selected', on);
    if(on){ el.style.background = el.dataset.color; el.style.borderColor = el.dataset.color; el.style.color = '#0a0e14'; }
    else { el.style.background=''; el.style.borderColor=''; el.style.color=''; }
  });
}

function renderModalSubtasks() {
  const wrap = cache$('#modalSubtaskList');
  wrap.innerHTML = '';
  if(!currentModalSubtasks.length) {
    wrap.innerHTML = `<div style="text-align:center;color:var(--text-faint);font-size:12px;padding:8px 0;">No subtasks created</div>`;
    return;
  }
  currentModalSubtasks.forEach((s, idx) => {
    const item = document.createElement('div');
    item.className = `subtask-item ${s.done?'done':''}`;
    item.innerHTML = `
      <input type="checkbox" ${s.done?'checked':''} data-index="${idx}">
      <span>${escapeHTML(s.title)}</span>
      <button class="subtask-del-btn" data-index="${idx}">✕</button>
    `;
    wrap.appendChild(item);
  });
}

function addSubtaskFromModal() {
  const input = cache$('#newSubtaskTitle');
  const title = input.value.trim();
  if(!title) return;
  currentModalSubtasks.push({ title, done: false });
  input.value = '';
  renderModalSubtasks();
}

function saveTaskFromModal(){
  const title = cache$('#taskTitle').value.trim();
  if(!title){ toast('Give the task a title first','amber'); cache$('#taskTitle').focus(); return; }
  let project = cache$('#taskProject').value;
  if(project==='__new'){
    const name = prompt('New project name:');
    if(!name || !name.trim()){ return; }
    project = uid();
    state.projects.push({ id:project, name:name.trim(), color: PROJECT_PALETTE[state.projects.length % PROJECT_PALETTE.length] });
  }
  const priority = cache$('#taskPriorityPills').querySelector('.pill-opt.selected')?.dataset.value || 'medium';
  const status = cache$('#taskStatusSelect').value;
  const due = cache$('#taskDue').value || todayISO();
  const notes = cache$('#taskNotes').value.trim();

  if(editingTaskId){
    const t = state.tasks.find(x=>x.id===editingTaskId);
    const wasDone = t.status==='done';
    Object.assign(t, { title, project, priority, status, due, notes, subtasks: currentModalSubtasks });
    if(status==='done' && !wasDone){ t.completedAt = todayISO(); bumpHistory(todayISO(),1); }
    if(wasDone && status!=='done'){ t.completedAt=null; }
    toast('Task updated','cyan');
  } else {
    state.tasks.push({ id:uid(), title, project, priority, status, due, notes, subtasks: currentModalSubtasks, timeSpentSec: 0, createdAt: todayISO(), completedAt: status==='done'?todayISO():null });
    if(status==='done') bumpHistory(todayISO(),1);
    toast('Task added','green');
  }
  persist();
  closeTaskModal();
  renderView(currentView);
  if(currentView!=='dashboard') renderDashboard();
}

function deleteTask(id){
  // Stop active timer if running on this task
  if (activeTaskTimerId === id) stopActiveTaskTimer();
  
  const idx = state.tasks.findIndex(t=>t.id===id);
  if(idx<0) return;
  state.tasks.splice(idx,1);
  persist();
  toast('Task deleted','red');
  renderView(currentView);
  renderDashboard();
}

function toggleTaskDone(id){
  const t = state.tasks.find(x=>x.id===id);
  if(!t) return;
  const wasDone = t.status==='done';
  t.status = wasDone ? 'todo' : 'done';
  t.completedAt = wasDone ? null : todayISO();
  bumpHistory(todayISO(), wasDone ? -1 : 1);
  persist();
  renderView(currentView);
  renderDashboard();
}

/* ---------------------------------------------------------
   16. Goal modal
   --------------------------------------------------------- */
let editingGoalId = null;
function openGoalModal(goalId=null){
  editingGoalId = goalId;
  const g = goalId ? state.goals.find(x=>x.id===goalId) : null;
  cache$('#goalModalTitleText').textContent = g ? 'Edit goal' : 'New goal';
  cache$('#goalDeleteBtn').classList.toggle('hidden', !g);
  cache$('#goalTitle').value = g ? g.title : '';
  cache$('#goalDesc').value = g ? (g.description||'') : '';
  cache$('#goalCategory').value = g ? g.category : 'Career';
  cache$('#goalTarget').value = g ? g.target : todayISO();
  cache$('#goalProgress').value = g ? g.progress : 0;
  cache$('#goalProgressLabel').textContent = `${g?g.progress:0}%`;
  cache$('#goalModalBackdrop').classList.add('open');
  setTimeout(()=> cache$('#goalTitle').focus(), 250);
}
function closeGoalModal(){ cache$('#goalModalBackdrop').classList.remove('open'); editingGoalId=null; }

function saveGoalFromModal(){
  const title = cache$('#goalTitle').value.trim();
  if(!title){ toast('Give the goal a title first','amber'); cache$('#goalTitle').focus(); return; }
  const description = cache$('#goalDesc').value.trim();
  const category = cache$('#goalCategory').value;
  const target = cache$('#goalTarget').value || todayISO();
  const progress = clamp(parseInt(cache$('#goalProgress').value||'0',10),0,100);

  if(editingGoalId){
    const g = state.goals.find(x=>x.id===editingGoalId);
    Object.assign(g, { title, description, category, target, progress });
    toast('Goal updated','cyan');
  } else {
    state.goals.push({ id:uid(), title, description, category, target, progress, createdAt: todayISO() });
    toast('Goal added','green');
  }
  persist();
  closeGoalModal();
  renderGoals();
  if(currentView==='dashboard') renderDashboard();
}
function deleteGoal(id){
  const idx = state.goals.findIndex(g=>g.id===id);
  if(idx<0) return;
  state.goals.splice(idx,1);
  persist();
  toast('Goal deleted','red');
  renderGoals();
}

/* ---------------------------------------------------------
   17. Pomodoro timer
   --------------------------------------------------------- */
const pomo = {
  mode:'work', // work | short | long
  running:false,
  remaining:25*60,
  timer:null,
};
function pomoDurationFor(mode){
  return { work: state.pomodoro.workMin, short: state.pomodoro.shortMin, long: state.pomodoro.longMin }[mode] * 60;
}
function renderPomo(){
  const total = pomoDurationFor(pomo.mode);
  const mm = pad2(Math.floor(pomo.remaining/60)), ss = pad2(pomo.remaining%60);
  cache$('#pomoDisplay').textContent = `${mm}:${ss}`;
  cache$('#pomoMiniTime').textContent = `${mm}:${ss}`;
  $$('.pomo-modes button').forEach(b=> b.classList.toggle('active', b.dataset.mode===pomo.mode));

  const r = 26, circumference = 2*Math.PI*r;
  const progress = 1 - (pomo.remaining/total);
  const offset = circumference * (1-progress);
  const ring = cache$('#pomoRingFg');
  ring.style.strokeDasharray = circumference;
  ring.style.strokeDashoffset = offset;
  const miniRing = cache$('#pomoRingFgMini');
  miniRing.style.strokeDasharray = circumference;
  miniRing.style.strokeDashoffset = offset;

  cache$('#pomoStartPause').textContent = pomo.running ? 'Pause' : (pomo.remaining<total ? 'Resume' : 'Start');

  const dots = cache$('#pomoSessions');
  dots.innerHTML = '';
  for(let i=0;i<4;i++){
    const d = document.createElement('span');
    d.className = 'pomo-dot' + (i < (state.pomodoro.sessionsDone%4) ? ' filled' : '');
    dots.appendChild(d);
  }
}
function pomoTick(){
  if(pomo.remaining>0){
    pomo.remaining--;
    renderPomo();
  } else {
    clearInterval(pomo.timer);
    pomo.running = false;
    playChime();
    
    // Stop ambient noise when focus timer ends
    pomoSynth.stopCurrent();
    cache$('#synthSoundSelect').value = 'none';
    
    if(pomo.mode==='work'){
      state.pomodoro.sessionsDone++;
      persist();
      toast('Focus session complete — take a break','green');
      pomo.mode = (state.pomodoro.sessionsDone % 4===0) ? 'long' : 'short';
    } else {
      toast('Break over — back to it','amber');
      pomo.mode = 'work';
    }
    pomo.remaining = pomoDurationFor(pomo.mode);
    renderPomo();
  }
}
function pomoStartPause(){
  if(pomo.running){
    clearInterval(pomo.timer);
    pomo.running = false;
    pomoSynth.stopCurrent(); // Mute synth when paused
  } else {
    pomo.running = true;
    pomo.timer = setInterval(pomoTick, 1000);
    
    // Restart synth ambient noise if selected
    const soundType = cache$('#synthSoundSelect').value;
    if (soundType !== 'none') pomoSynth.setSound(soundType);
  }
  renderPomo();
}
function pomoReset(){
  clearInterval(pomo.timer);
  pomo.running = false;
  pomo.remaining = pomoDurationFor(pomo.mode);
  pomoSynth.stopCurrent();
  cache$('#synthSoundSelect').value = 'none';
  renderPomo();
}
function pomoSetMode(mode){
  clearInterval(pomo.timer);
  pomo.running = false;
  pomo.mode = mode;
  pomo.remaining = pomoDurationFor(mode);
  pomoSynth.stopCurrent();
  cache$('#synthSoundSelect').value = 'none';
  renderPomo();
}
function playChime(){
  try{
    const ctx = new (window.AudioContext||window.webkitAudioContext)();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination);
    o.frequency.value = 660; g.gain.value = .08;
    o.start();
    o.frequency.linearRampToValueAtTime(880, ctx.currentTime+.2);
    g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime+.5);
    o.stop(ctx.currentTime+.5);
  }catch(e){ /* audio not available */ }
}

/* ---------------------------------------------------------
   18. Web Audio Focus Noise Synthesizer (PomoSynth)
   --------------------------------------------------------- */
const pomoSynth = {
  ctx: null,
  nodes: {},
  currentSound: 'none',
  volume: 0.4,
  chimeTimer: null,

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.nodes.masterGain = this.ctx.createGain();
      this.nodes.masterGain.gain.value = this.volume;
      this.nodes.masterGain.connect(this.ctx.destination);
    } catch (e) {
      console.warn('Web Audio synthesis is not supported in this browser.', e);
    }
  },

  setVolume(val) {
    this.volume = val;
    if (this.nodes.masterGain && this.ctx) {
      this.nodes.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  },

  setSound(soundType) {
    this.init();
    if (!this.ctx) return;

    this.stopCurrent();
    this.currentSound = soundType;
    if (soundType === 'none') return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    if (soundType === 'rumble') {
      this.playRumble();
    } else if (soundType === 'rain') {
      this.playRain();
    } else if (soundType === 'chimes') {
      this.playChimes();
    }
  },

  stopCurrent() {
    if (this.chimeTimer) {
      clearInterval(this.chimeTimer);
      this.chimeTimer = null;
    }
    if (this.nodes.rumbleNode) {
      try { this.nodes.rumbleNode.stop(); } catch(e){}
      this.nodes.rumbleNode = null;
    }
    if (this.nodes.rumbleLfo) {
      try { this.nodes.rumbleLfo.stop(); } catch(e){}
      this.nodes.rumbleLfo = null;
    }
    if (this.nodes.rainNode) {
      try { this.nodes.rainNode.stop(); } catch(e){}
      this.nodes.rainNode = null;
    }
    if (this.nodes.rainLfo) {
      try { this.nodes.rainLfo.stop(); } catch(e){}
      this.nodes.rainLfo = null;
    }
    if (this.nodes.chimesGain) {
      try { this.nodes.chimesGain.disconnect(); } catch(e){}
      this.nodes.chimesGain = null;
    }
  },

  createBrownNoise() {
    const bufferSize = 10 * this.ctx.sampleRate;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + (0.02 * white)) / 1.02;
      lastOut = output[i];
      output[i] *= 3.5; // Gain factor
    }
    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;
    return noiseSource;
  },

  createPinkNoise() {
    const bufferSize = 10 * this.ctx.sampleRate;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
      output[i] *= 0.11; // Gain factor
      b6 = white * 0.115926;
    }
    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;
    return noiseSource;
  },

  playRumble() {
    // Space Engine low rumble
    const source = this.createBrownNoise();
    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 90;

    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.12;

    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 25;

    lfo.connect(lfoGain);
    lfoGain.connect(lowpass.frequency);

    const soundGain = this.ctx.createGain();
    soundGain.gain.value = 1.6;

    source.connect(lowpass);
    lowpass.connect(soundGain);
    soundGain.connect(this.nodes.masterGain);

    source.start();
    lfo.start();

    this.nodes.rumbleNode = source;
    this.nodes.rumbleLfo = lfo;
  },

  playRain() {
    // Solar Static Rain
    const source = this.createPinkNoise();
    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.value = 900;
    bandpass.Q.value = 1.2;

    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.07;

    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 350;

    lfo.connect(lfoGain);
    lfoGain.connect(bandpass.frequency);

    const soundGain = this.ctx.createGain();
    soundGain.gain.value = 0.85;

    source.connect(bandpass);
    bandpass.connect(soundGain);
    soundGain.connect(this.nodes.masterGain);

    source.start();
    lfo.start();

    this.nodes.rainNode = source;
    this.nodes.rainLfo = lfo;
  },

  playChimes() {
    // Nebula bells chimes playing soft melodies
    this.nodes.chimesGain = this.ctx.createGain();
    this.nodes.chimesGain.gain.value = 0.45;
    this.nodes.chimesGain.connect(this.nodes.masterGain);

    const freqs = [196.00, 220.00, 261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25]; // Pentatonic Major
    const playChimeNode = () => {
      if (!this.ctx || !this.nodes.chimesGain) return;
      const f = freqs[Math.floor(Math.random()*freqs.length)];
      
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.value = f;
      
      oscGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      oscGain.gain.exponentialRampToValueAtTime(0.18, this.ctx.currentTime + 0.05);
      oscGain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 4.5); // long decay
      
      osc.connect(oscGain);
      oscGain.connect(this.nodes.chimesGain);
      
      osc.start();
      osc.stop(this.ctx.currentTime + 5.0);
    };

    playChimeNode();
    this.chimeTimer = setInterval(() => {
      if(Math.random() > 0.35) playChimeNode();
    }, 2800);
  }
};

/* ---------------------------------------------------------
   19. Command Palette (`Ctrl + K` or `/`)
   --------------------------------------------------------- */
let isCpOpen = false;
let cpFilteredItems = [];
let cpSelectedIndex = 0;

function toggleCommandPalette(){
  if(isCpOpen) closeCommandPalette(); else openCommandPalette();
}
function openCommandPalette(){
  isCpOpen = true;
  cache$('#commandPaletteBackdrop').classList.add('open');
  const input = cache$('#commandPaletteInput');
  input.value = '';
  queryCommandPalette('');
  setTimeout(()=> input.focus(), 80);
}
function closeCommandPalette(){
  isCpOpen = false;
  cache$('#commandPaletteBackdrop').classList.remove('open');
}

function queryCommandPalette(q){
  const results = cache$('#commandPaletteResults');
  results.innerHTML = '';
  cpFilteredItems = [];
  cpSelectedIndex = 0;

  const query = q.trim().toLowerCase();

  // If query starts with `/`, render action commands
  if (query.startsWith('/') || query === '') {
    const rawActions = [
      { type:'cmd', name:'/view deck', desc:'Switch to Dashboard view', action:()=> switchView('dashboard') },
      { type:'cmd', name:'/view tasks', desc:'Switch to Task list', action:()=> switchView('tasks') },
      { type:'cmd', name:'/view board', desc:'Switch to Kanban board', action:()=> switchView('kanban') },
      { type:'cmd', name:'/view goals', desc:'Switch to Goals page', action:()=> switchView('goals') },
      { type:'cmd', name:'/view cal', desc:'Switch to Calendar page', action:()=> switchView('calendar') },
      { type:'cmd', name:'/view data', desc:'Switch to Analytics', action:()=> switchView('analytics') },
      
      { type:'cmd', name:'/theme cosmic', desc:'Select Cosmic Void theme', action:()=> applyTheme('cosmic') },
      { type:'cmd', name:'/theme cyberpunk', desc:'Select Cyberpunk theme', action:()=> applyTheme('cyberpunk') },
      { type:'cmd', name:'/theme aurora', desc:'Select Aurora theme', action:()=> applyTheme('aurora') },
      { type:'cmd', name:'/theme solar', desc:'Select Solar theme', action:()=> applyTheme('solar') },
      
      { type:'cmd', name:'/pomo start', desc:'Start Pomodoro Focus Timer', action:()=> { if(!pomo.running) pomoStartPause(); } },
      { type:'cmd', name:'/pomo pause', desc:'Pause Pomodoro Focus Timer', action:()=> { if(pomo.running) pomoStartPause(); } },
      { type:'cmd', name:'/pomo reset', desc:'Reset Pomodoro Focus Timer', action:()=> pomoReset() },
      { type:'cmd', name:'/pomo mode work', desc:'Set Pomodoro to 25m Focus', action:()=> pomoSetMode('work') },
      { type:'cmd', name:'/pomo mode short', desc:'Set Pomodoro to 5m Short Break', action:()=> pomoSetMode('short') },
      { type:'cmd', name:'/pomo mode long', desc:'Set Pomodoro to 15m Long Break', action:()=> pomoSetMode('long') },
    ];
    
    // Quick Add templates
    if (query.startsWith('/task ')) {
      const taskTitle = q.substring(6).trim();
      rawActions.unshift({
        type: 'cmd',
        name: `/task ${taskTitle}`,
        desc: `Create a new task with title: "${taskTitle}"`,
        action: () => {
          if(!taskTitle) return;
          state.tasks.push({ id:uid(), title:taskTitle, project:state.projects[0]?.id||'', priority:'medium', status:'todo', due:todayISO(), notes:'', subtasks:[], timeSpentSec:0, createdAt:todayISO(), completedAt:null });
          persist();
          toast('Task created via command!','green');
          renderView(currentView);
          closeCommandPalette();
        }
      });
    }
    
    if (query.startsWith('/goal ')) {
      const goalTitle = q.substring(6).trim();
      rawActions.unshift({
        type: 'cmd',
        name: `/goal ${goalTitle}`,
        desc: `Create a new goal with title: "${goalTitle}"`,
        action: () => {
          if(!goalTitle) return;
          state.goals.push({ id:uid(), title:goalTitle, description:'', category:'Career', target:todayISO(), progress:0, createdAt:todayISO() });
          persist();
          toast('Goal created via command!','green');
          if(currentView==='goals') renderGoals();
          closeCommandPalette();
        }
      });
    }

    cpFilteredItems = rawActions.filter(a => a.name.includes(query) || a.desc.toLowerCase().includes(query));
  }

  // Also query tasks & goals if query is not strictly a slash command action
  if (!query.startsWith('/') || query.length > 2) {
    const tasksMatch = state.tasks
      .filter(t => t.title.toLowerCase().includes(query) || (t.notes||'').toLowerCase().includes(query))
      .map(t => ({
        type: 'task',
        name: t.title,
        desc: `Task · ${fmtDate(t.due)} · Status: ${statusOf(t.status).label}`,
        action: () => { closeCommandPalette(); openTaskModal(t.id); }
      }));
      
    const goalsMatch = state.goals
      .filter(g => g.title.toLowerCase().includes(g) || (g.description||'').toLowerCase().includes(query))
      .map(g => ({
        type: 'goal',
        name: g.title,
        desc: `Goal · Target: ${fmtDate(g.target)} · ${g.progress}%`,
        action: () => { closeCommandPalette(); openGoalModal(g.id); }
      }));

    cpFilteredItems = cpFilteredItems.concat(tasksMatch).concat(goalsMatch);
  }

  // Slice results list
  cpFilteredItems = cpFilteredItems.slice(0, 10);

  if(!cpFilteredItems.length){
    results.innerHTML = `<div style="padding:22px;text-align:center;color:var(--text-faint);font-size:13px;font-family:var(--font-mono)">No commands or tasks found</div>`;
    return;
  }

  cpFilteredItems.forEach((item, index) => {
    const el = document.createElement('div');
    el.className = `cp-item ${index===0?'selected':''}`;
    
    // Choose icon
    let icon = '<circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/>';
    if(item.type==='task') icon = '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12l2.5 2.5L16 9"/>';
    if(item.type==='goal') icon = '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/>';

    el.innerHTML = `
      <span class="cp-item-icon"><svg viewBox="0 0 24 24">${icon}</svg></span>
      <div class="cp-item-main">
        <span class="cp-item-title">${escapeHTML(item.name)}</span>
        <span class="cp-item-subtitle">${escapeHTML(item.desc)}</span>
      </div>
      <span class="cp-item-tag">${item.type.toUpperCase()}</span>
    `;
    el.addEventListener('click', item.action);
    results.appendChild(el);
  });
}

function highlightCpItem(items){
  items.forEach((el, index) => {
    el.classList.toggle('selected', index === cpSelectedIndex);
    if(index === cpSelectedIndex) el.scrollIntoView({ block: 'nearest' });
  });
}

/* ---------------------------------------------------------
   20. Misc helpers
   --------------------------------------------------------- */
function escapeHTML(str=''){
  return str.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

/* ---------------------------------------------------------
   21. Event bindings
   --------------------------------------------------------- */
function bindEvents(){
  // Nav clicks
  $$('.nav-btn, .mobile-tabbar button').forEach(btn=>{
    btn.addEventListener('click', ()=> switchView(btn.dataset.view));
  });

  // Theme click listeners
  cache$('.theme-picker-panel').addEventListener('click', e => {
    const btn = e.target.closest('[data-theme]');
    if (btn) applyTheme(btn.dataset.theme);
  });

  // Add task & goals trigger
  cache$('#btnAddTask').addEventListener('click', ()=> openTaskModal());
  cache$('#btnAddGoal').addEventListener('click', ()=> openGoalModal());

  // Search input typing
  cache$('#searchInput').addEventListener('input', e=>{
    taskFilters.search = e.target.value;
    if(currentView!=='tasks') switchView('tasks'); else renderTasks();
  });

  // Task list action delegates
  cache$('#taskListContainer').addEventListener('click', e=>{
    const row = e.target.closest('.task-row');
    if(!row) return;
    const id = row.dataset.id;
    const action = e.target.closest('[data-action]')?.dataset.action;
    
    if(action==='toggle') toggleTaskDone(id);
    else if(action==='edit') openTaskModal(id);
    else if(action==='time') toggleTaskTimer(id);
    else if(action==='delete'){ if(confirm('Delete this task?')) deleteTask(id); }
    else {
      if (!e.target.closest('[data-action]') && !e.target.closest('.task-check')) openTaskModal(id);
    }
  });

  // Project filter chips
  cache$('#projectChips').addEventListener('click', e=>{
    const chip = e.target.closest('[data-project]');
    if(!chip) return;
    taskFilters.project = chip.dataset.project;
    renderTasks();
  });
  
  cache$('#priorityFilter').addEventListener('change', e=>{ taskFilters.priority = e.target.value; renderTasks(); });
  cache$('#statusFilter').addEventListener('change', e=>{ taskFilters.status = e.target.value; renderTasks(); });
  cache$('#sortSelect').addEventListener('change', e=>{ taskFilters.sort = e.target.value; renderTasks(); });

  // Goals grid edit/delete delegate
  cache$('#goalsGrid').addEventListener('click', e=>{
    const editBtn = e.target.closest('[data-action="edit-goal"]');
    const delBtn = e.target.closest('[data-action="delete-goal"]');
    if(editBtn) openGoalModal(editBtn.dataset.id);
    else if(delBtn){ if(confirm('Delete this goal?')) deleteGoal(delBtn.dataset.id); }
  });

  // Calendar pagers
  cache$('#calPrev').addEventListener('click', ()=>{ calCursor.setMonth(calCursor.getMonth()-1); renderCalendar(); });
  cache$('#calNext').addEventListener('click', ()=>{ calCursor.setMonth(calCursor.getMonth()+1); renderCalendar(); });

  // Task modal triggers
  cache$('#taskModalClose').addEventListener('click', closeTaskModal);
  cache$('#taskModalCancel').addEventListener('click', closeTaskModal);
  cache$('#taskModalSave').addEventListener('click', saveTaskFromModal);
  
  cache$('#taskDeleteBtn').addEventListener('click', ()=>{ 
    if(editingTaskId && confirm('Delete this task?')){ 
      deleteTask(editingTaskId); 
      closeTaskModal(); 
    } 
  });
  
  cache$('#taskModalBackdrop').addEventListener('click', e=>{ 
    if(e.target.id==='taskModalBackdrop') closeTaskModal(); 
  });
  
  cache$('#taskPriorityPills').addEventListener('click', e=>{
    const opt = e.target.closest('.pill-opt');
    if(!opt) return;
    setPillSelection(cache$('#taskPriorityPills'), opt.dataset.value);
  });

  // Task subtasks interactive handlers
  cache$('#btnAddSubtask').addEventListener('click', addSubtaskFromModal);
  cache$('#newSubtaskTitle').addEventListener('keydown', e => {
    if(e.key==='Enter') { e.preventDefault(); addSubtaskFromModal(); }
  });
  cache$('#modalSubtaskList').addEventListener('click', e => {
    const chk = e.target.closest('input[type="checkbox"]');
    const del = e.target.closest('.subtask-del-btn');
    if(chk) {
      const idx = parseInt(chk.dataset.index, 10);
      currentModalSubtasks[idx].done = chk.checked;
      renderModalSubtasks();
    } else if(del) {
      const idx = parseInt(del.dataset.index, 10);
      currentModalSubtasks.splice(idx, 1);
      renderModalSubtasks();
    }
  });

  // Goal modal triggers
  cache$('#goalModalClose').addEventListener('click', closeGoalModal);
  cache$('#goalModalCancel').addEventListener('click', closeGoalModal);
  cache$('#goalModalSave').addEventListener('click', saveGoalFromModal);
  
  cache$('#goalDeleteBtn').addEventListener('click', ()=>{ 
    if(editingGoalId && confirm('Delete this goal?')){ 
      deleteGoal(editingGoalId); 
      closeGoalModal(); 
    } 
  });
  
  cache$('#goalModalBackdrop').addEventListener('click', e=>{ 
    if(e.target.id==='goalModalBackdrop') closeGoalModal(); 
  });
  
  cache$('#goalProgress').addEventListener('input', e=>{ 
    cache$('#goalProgressLabel').textContent = `${e.target.value}%`; 
  });

  // Pomodoro timer panel togglers
  cache$('#pomoCollapsed').addEventListener('click', ()=> cache$('#pomodoroWidget').classList.add('open'));
  cache$('#pomoClose').addEventListener('click', ()=> cache$('#pomodoroWidget').classList.remove('open'));
  cache$('#pomoStartPause').addEventListener('click', pomoStartPause);
  cache$('#pomoReset').addEventListener('click', pomoReset);
  $$('.pomo-modes button').forEach(b=> b.addEventListener('click', ()=> pomoSetMode(b.dataset.mode)));

  // Synth Audio Event Listeners
  cache$('#synthSoundSelect').addEventListener('change', e => {
    // Only synthesize sound if focus timer is running
    if (pomo.running) {
      pomoSynth.setSound(e.target.value);
    } else {
      toast('Focus timer is paused. Ambient sound starts with timer.','cyan');
      e.target.value = 'none';
    }
  });
  cache$('#synthVolume').addEventListener('input', e => {
    pomoSynth.setVolume(parseFloat(e.target.value) / 100);
  });

  // Command palette setup
  initCommandPalette();

  // Keyboard hotkeys
  document.addEventListener('keydown', e=>{
    if(e.key==='Escape'){ 
      closeTaskModal(); 
      closeGoalModal(); 
      closeCommandPalette();
    }
    if(e.key==='n' && !['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){ 
      openTaskModal(); 
    }
  });
}

function initCommandPalette() {
  const backdrop = cache$('#commandPaletteBackdrop');
  const input = cache$('#commandPaletteInput');
  const results = cache$('#commandPaletteResults');
  
  input.addEventListener('input', e => {
    queryCommandPalette(e.target.value);
  });
  
  input.addEventListener('keydown', e => {
    const items = results.querySelectorAll('.cp-item');
    if (!items.length) return;
    
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      cpSelectedIndex = (cpSelectedIndex + 1) % items.length;
      highlightCpItem(items);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      cpSelectedIndex = (cpSelectedIndex - 1 + items.length) % items.length;
      highlightCpItem(items);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      items[cpSelectedIndex].click();
    }
  });
  
  document.addEventListener('keydown', e => {
    if (e.key === 'k' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      toggleCommandPalette();
    }
  });
}

/* ---------------------------------------------------------
   22. Init
   --------------------------------------------------------- */
function init(){
  loadState();
  initStarfield();
  runBoot();
  
  // Apply saved theme state
  applyTheme(state.settings?.theme || 'cosmic');
  
  tickClock(); 
  setInterval(tickClock, 1000);
  
  bindEvents();
  renderPomo();
  switchView('dashboard');
}
document.addEventListener('DOMContentLoaded', init);
