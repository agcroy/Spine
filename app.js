// ===================================================================
// STATE
// ===================================================================
let state = {
  routines: [],          // array of routine objects (see data.js shape)
  hourlyOn: true,
  towelWeek: 1,
  log: {},               // { 'YYYY-MM-DD': { doneBlockIds: [...], adhoc: [...] } }
  lastMorningPromptDate: null,
  recurringCandidates: {} // { 'name|time': count } — tracks repeats to suggest "make permanent"
};

const todayKey = () => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
};

function ensureTodayLog(){
  const k = todayKey();
  if (!state.log[k]) state.log[k] = { doneBlockIds: [], adhoc: [] };
  return state.log[k];
}

// ===================================================================
// PERSISTENCE — IndexedDB (works as a standalone PWA, no server needed)
// ===================================================================
const DB_NAME = 'spine-db';
const STORE = 'kv';
let dbPromise = null;

function openDB(){
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function idbGet(key){
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(key, value){
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function loadState(){
  try {
    const saved = await idbGet('spine-state');
    if (saved) {
      const parsed = JSON.parse(saved);
      state = Object.assign(state, parsed);
    } else {
      state.routines = JSON.parse(JSON.stringify(DEFAULT_ROUTINES));
      await saveState();
    }
  } catch (e) {
    console.error('Load failed, using defaults', e);
    state.routines = JSON.parse(JSON.stringify(DEFAULT_ROUTINES));
  }
}

let saveTimeout = null;
function saveState(){
  return new Promise((resolve) => {
    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(async () => {
      try {
        await idbSet('spine-state', JSON.stringify(state));
      } catch (e) {
        console.error('Save failed', e);
      }
      resolve();
    }, 200);
  });
}

// ===================================================================
// CLOCK + DAY RAIL
// ===================================================================
function pad(n){ return String(n).padStart(2,'0'); }
function timeToMinutes(t){ const [h,m] = t.split(':').map(Number); return h*60+m; }
function nowMinutes(){ const d = new Date(); return d.getHours()*60 + d.getMinutes(); }
function fmtTime(mins){
  let h = Math.floor(mins/60), m = mins%60;
  const ap = h >= 12 ? 'PM' : 'AM';
  let h12 = h % 12; if (h12 === 0) h12 = 12;
  return `${h12}:${pad(m)} ${ap}`;
}

function updateClock(){
  const d = new Date();
  document.getElementById('clockDisplay').textContent = pad(d.getHours()) + ':' + pad(d.getMinutes());
}

// ===================================================================
// TODAY VIEW RENDERING
// ===================================================================
function getTodaysBlocks(){
  // merge routines (sorted by time) with today's logged ad-hoc items
  const log = ensureTodayLog();
  const blocks = state.routines.map(r => ({
    kind: 'routine',
    id: r.id,
    title: r.name,
    time: r.time,
    sub: r.lengthMin + ' min',
    routine: r
  }));
  log.adhoc.forEach(a => {
    blocks.push({
      kind: a.kind, // 'meeting' | 'activity'
      id: a.id,
      title: a.name,
      time: a.start,
      sub: a.dur ? a.dur + ' min · ' + a.kind : a.kind,
      adhocRef: a
    });
  });
  blocks.sort((a,b) => timeToMinutes(a.time) - timeToMinutes(b.time));
  return blocks;
}

function renderToday(){
  const blocks = getTodaysBlocks();
  const log = ensureTodayLog();
  const listEl = document.getElementById('blockList');
  const nm = nowMinutes();

  let html = '';
  let activeFound = false;
  blocks.forEach((b, idx) => {
    const bMin = timeToMinutes(b.time);
    const isDone = b.kind === 'routine'
      ? log.doneBlockIds.includes(b.id)
      : !!b.adhocRef.acknowledged;
    const isActive = !activeFound && !isDone && Math.abs(bMin - nm) <= 20;
    if (isActive) activeFound = true;

    const classes = ['block'];
    if (isDone) classes.push('done');
    if (isActive) classes.push('active');
    if (b.kind !== 'routine') classes.push('adhoc');

    const actionHtml = b.kind === 'routine'
      ? `<div class="block-go" onclick="startRoutine('${b.id}')">${isDone ? 'Redo' : 'Start'}</div>`
      : `<div class="block-check" onclick="toggleAdhocDone('${b.id}')">${isDone ? '✓' : ''}</div>`;

    html += `
      <div class="${classes.join(' ')}">
        <div class="block-left">
          <div class="block-time mono">${fmtTime(bMin)}</div>
          <div class="block-title">${escapeHtml(b.title)}</div>
          <div class="block-sub">${escapeHtml(b.sub)}</div>
        </div>
        ${actionHtml}
      </div>`;
  });
  listEl.innerHTML = html || '<div class="empty-note">No routines yet. Add one from the Routines tab.</div>';

  // rail "now" marker position
  const wrap = document.getElementById('railWrap');
  const railLine = wrap.querySelector('.rail-line');
  const startMin = 7*60, endMin = 18*60; // 7am–6pm visual window
  const pct = Math.min(1, Math.max(0, (nm - startMin) / (endMin - startMin)));
  const railHeight = railLine ? railLine.offsetHeight : 400;
  document.getElementById('railNow').style.top = (pct * railHeight) + 'px';

  renderAdhocList();
}

function renderAdhocList(){
  const log = ensureTodayLog();
  const el = document.getElementById('adhocList');
  const empty = document.getElementById('adhocEmpty');
  if (log.adhoc.length === 0){
    el.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  el.innerHTML = log.adhoc.map(a => `
    <div class="upcoming-item">
      <div>
        <div class="n">${escapeHtml(a.name)}</div>
        <div class="t">${fmtTime(timeToMinutes(a.start))} · ${a.kind}${a.dur ? ' · ' + a.dur + ' min' : ''}</div>
      </div>
      <button onclick="removeAdhoc('${a.id}')">✕</button>
    </div>
  `).join('');
}

function escapeHtml(s){
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function toggleAdhocDone(id){
  const log = ensureTodayLog();
  const item = log.adhoc.find(a => a.id === id);
  if (item) item.acknowledged = !item.acknowledged;
  saveState();
  renderToday();
}

function removeAdhoc(id){
  const log = ensureTodayLog();
  log.adhoc = log.adhoc.filter(a => a.id !== id);
  saveState();
  renderToday();
}

// ===================================================================
// VIEW SWITCHING
// ===================================================================
function switchView(name){
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-' + name).classList.add('active');
  document.querySelectorAll('.navbtn').forEach(b => b.classList.remove('on'));
  const btn = document.querySelector(`.navbtn[data-view="${name}"]`);
  if (btn) btn.classList.add('on');
  document.getElementById('fabBtn').style.display = (name === 'today') ? 'flex' : 'none';

  if (name === 'today') renderToday();
  if (name === 'library') renderLibrary();
  if (name === 'progress') renderProgress();
}

// ===================================================================
// LIBRARY VIEW — list of routines
// ===================================================================
function renderLibrary(){
  const el = document.getElementById('routineList');
  el.innerHTML = state.routines.map(r => {
    const meta = r.isPhaseRoutine
      ? `${fmtTime(timeToMinutes(r.time))} · ${r.lengthMin} min · ${r.phases.length} phases`
      : `${fmtTime(timeToMinutes(r.time))} · ${r.lengthMin} min · ${r.steps.length} steps`;
    const editBtn = r.isPhaseRoutine
      ? `<button onclick="alert('Phase routines are edited in code for now — ask Claude to adjust phases.')">View phases</button>`
      : `<button onclick="openRoutineDetail('${r.id}')">Edit steps</button>`;
    return `
    <div class="routine-card">
      <div class="rt-title">${escapeHtml(r.name)}</div>
      <div class="rt-meta">${meta}</div>
      <div class="rt-actions">
        <button onclick="startRoutine('${r.id}')">Start now</button>
        ${editBtn}
        <button onclick="deleteRoutine('${r.id}')" style="color:var(--parchment-dim)">Delete</button>
      </div>
    </div>
  `;
  }).join('');
}

function deleteRoutine(id){
  state.routines = state.routines.filter(r => r.id !== id);
  saveState();
  renderLibrary();
}

// ===================================================================
// ROUTINE DETAIL / STANDARDIZED STEP EDITOR
// ===================================================================
let activeRoutineId = null;

function openRoutineDetail(routineId){
  activeRoutineId = routineId;
  renderRoutineDetail();
  switchView('routine-detail');
}

function renderRoutineDetail(){
  const r = state.routines.find(x => x.id === activeRoutineId);
  if (!r) return;
  document.getElementById('routineDetailHeader').innerHTML = `
    <div class="rt-title" style="font-size:20px;">${escapeHtml(r.name)}</div>
    <div class="rt-meta">${fmtTime(timeToMinutes(r.time))} · ${r.lengthMin} min total</div>
  `;
  const list = document.getElementById('stepEditorList');
  if (r.steps.length === 0){
    list.innerHTML = '<div class="empty-note">No steps yet. Add one below — works the same for any kind of move.</div>';
    return;
  }
  list.innerHTML = r.steps.map((s, i) => `
    <div class="step-row">
      <div class="sr-left">
        <div class="sr-num mono">${i+1}</div>
        <div>
          <div class="sr-title">${escapeHtml(s.title)}</div>
          <div class="sr-detail">${escapeHtml(s.detail || (s.type === 'timer' ? s.seconds + ' sec' : s.count + ' reps'))}</div>
        </div>
      </div>
      <div class="sr-actions">
        <button onclick="moveStep(${i}, -1)">↑</button>
        <button onclick="moveStep(${i}, 1)">↓</button>
        <button class="danger" onclick="deleteStep(${i})">✕</button>
      </div>
    </div>
  `).join('');
}

function moveStep(index, dir){
  const r = state.routines.find(x => x.id === activeRoutineId);
  const newIndex = index + dir;
  if (newIndex < 0 || newIndex >= r.steps.length) return;
  [r.steps[index], r.steps[newIndex]] = [r.steps[newIndex], r.steps[index]];
  saveState();
  renderRoutineDetail();
}

function deleteStep(index){
  const r = state.routines.find(x => x.id === activeRoutineId);
  r.steps.splice(index, 1);
  saveState();
  renderRoutineDetail();
}

// --- standardized add-step modal: identical fields for any routine ---
let stepTypeSelected = 'timer';

function openAddStep(){
  document.getElementById('stepModalTitle').textContent = 'Add step';
  document.getElementById('stepName').value = '';
  document.getElementById('stepDetailInput').value = '';
  document.getElementById('stepSeconds').value = '';
  document.getElementById('stepCount').value = '';
  document.getElementById('stepHowTo').value = '';
  selectStepType('timer');
  document.getElementById('stepModal').classList.add('active');
}
function closeStepModal(){
  document.getElementById('stepModal').classList.remove('active');
}
function selectStepType(type){
  stepTypeSelected = type;
  document.querySelectorAll('#stepTypeChips .chip').forEach(c => {
    c.classList.toggle('sel', c.dataset.type === type);
  });
  document.getElementById('stepSecondsRow').style.display = type === 'timer' ? 'block' : 'none';
  document.getElementById('stepCountRow').style.display = type === 'reps' ? 'block' : 'none';
}
function saveStep(){
  const name = document.getElementById('stepName').value.trim();
  if (!name) return;
  const detail = document.getElementById('stepDetailInput').value.trim();
  const howTo = document.getElementById('stepHowTo').value.trim();
  const r = state.routines.find(x => x.id === activeRoutineId);

  const step = {
    title: name,
    detail: detail || null,
    type: stepTypeSelected,
    howTo: howTo || (name + ' how to')  // standardized default: always searchable
  };
  if (stepTypeSelected === 'timer') {
    step.seconds = parseInt(document.getElementById('stepSeconds').value, 10) || 30;
  } else {
    step.count = parseInt(document.getElementById('stepCount').value, 10) || 10;
  }
  r.steps.push(step);
  saveState();
  closeStepModal();
  renderRoutineDetail();
}

// ===================================================================
// NEW ROUTINE MODAL
// ===================================================================
function openAddRoutine(){
  document.getElementById('routineName').value = '';
  document.getElementById('routineTime').value = '';
  document.getElementById('routineLen').value = '';
  document.getElementById('routineModal').classList.add('active');
}
function closeAddRoutine(){
  document.getElementById('routineModal').classList.remove('active');
}
function saveRoutine(){
  const name = document.getElementById('routineName').value.trim();
  const time = document.getElementById('routineTime').value;
  const len = parseInt(document.getElementById('routineLen').value, 10) || 5;
  if (!name || !time) return;
  const r = {
    id: 'r-' + Date.now(),
    name, time, lengthMin: len,
    color: 'clay',
    steps: []
  };
  state.routines.push(r);
  saveState();
  closeAddRoutine();
  openRoutineDetail(r.id); // straight into the standardized step editor
}

// ===================================================================
// THE PLAYER — works identically for every routine, built-in or custom
// ===================================================================
let playerState = {
  routine: null,
  stepIndex: 0,
  timerInterval: null,
  remaining: 0,
  total: 0,
  paused: false,
  repsRemaining: 0,
  isHourly: false
};

function effectiveSeconds(step){
  if (step.progressive) {
    const found = TOWEL_PROGRESSION.find(t => t.week === state.towelWeek);
    return found ? found.seconds : step.seconds;
  }
  return step.seconds;
}

function startRoutine(routineId){
  const r = state.routines.find(x => x.id === routineId);
  if (!r) return;

  if (r.isPhaseRoutine) {
    startPhaseRoutine(r);
    return;
  }

  if (r.steps.length === 0){
    openRoutineDetail(r.id);
    return;
  }
  playerState.routine = r;
  playerState.stepIndex = 0;
  playerState.isHourly = false;
  playerState.mode = 'single';
  document.getElementById('player').classList.add('active');
  document.getElementById('toggleScreen').style.display = 'none';
  document.getElementById('phaseScreen').style.display = 'none';
  document.getElementById('singleStepBody').style.display = 'flex';
  renderPlayerStep();
}

function startHourlyNudge(){
  playerState.routine = { name: 'Hourly nudge', steps: HOURLY_NUDGE.steps };
  playerState.stepIndex = 0;
  playerState.isHourly = true;
  playerState.mode = 'single';
  document.getElementById('player').classList.add('active');
  document.getElementById('toggleScreen').style.display = 'none';
  document.getElementById('phaseScreen').style.display = 'none';
  document.getElementById('singleStepBody').style.display = 'flex';
  renderPlayerStep();
}

// ===================================================================
// PHASE-BASED PLAYER (padel routines): one phase = one page
// ===================================================================
let phaseState = {
  routine: null,
  activePhases: [],      // phases after toggle filtering
  phaseIndex: 0,
  toggleValues: {},       // { tag: true/false }
  moveTimers: {}          // per-move running timer state, keyed by move index in current phase
};

function startPhaseRoutine(r){
  phaseState.routine = r;
  phaseState.toggleValues = {};
  (r.toggles || []).forEach(t => { phaseState.toggleValues[t.tag] = t.defaultOn; });

  document.getElementById('player').classList.add('active');
  document.getElementById('singleStepBody').style.display = 'none';
  document.getElementById('phaseScreen').style.display = 'none';

  if (r.toggles && r.toggles.length > 0) {
    renderToggleScreen();
    document.getElementById('toggleScreen').style.display = 'flex';
  } else {
    beginPhaseRoutine();
  }
}

function renderToggleScreen(){
  const r = phaseState.routine;
  document.getElementById('toggleScreenTitle').textContent = r.name;
  document.getElementById('togglePhasesPreview').textContent =
    r.phases.map(p => p.title).join(' → ');

  const list = document.getElementById('toggleCardList');
  list.innerHTML = r.toggles.map(t => `
    <div class="toggle-card">
      <div>
        <div class="tc-label">${escapeHtml(t.label)}</div>
        <div class="tc-sub">${escapeHtml(t.sub)}</div>
      </div>
      <div class="toggle ${phaseState.toggleValues[t.tag] ? 'on' : ''}" onclick="flipToggle('${t.tag}')"><div class="knob"></div></div>
    </div>
  `).join('');
}

function flipToggle(tag){
  phaseState.toggleValues[tag] = !phaseState.toggleValues[tag];
  renderToggleScreen();
}

function beginPhaseRoutine(){
  const r = phaseState.routine;
  // filter phases: include if it has no tags, or all its tags are toggled on
  phaseState.activePhases = r.phases.filter(p => {
    if (!p.tags || p.tags.length === 0) return true;
    return p.tags.every(tag => phaseState.toggleValues[tag]);
  });
  phaseState.phaseIndex = 0;

  document.getElementById('toggleScreen').style.display = 'none';
  document.getElementById('phaseScreen').style.display = 'flex';
  renderPhase();
}

function renderPhase(){
  const phase = phaseState.activePhases[phaseState.phaseIndex];
  phaseState.moveTimers = {}; // reset running timers for the new phase

  document.getElementById('playerProgress').textContent =
    `${phaseState.phaseIndex+1} / ${phaseState.activePhases.length}`;
  document.getElementById('phaseTitle').textContent = phase.title;
  document.getElementById('phaseSub').textContent = phase.sub || '';

  const list = document.getElementById('moveList');
  list.innerHTML = phase.moves.map((m, i) => {
    const display = m.type === 'timer' ? fmtSec(m.seconds) : (m.count + '×');
    const howto = m.howTo ? `<a class="move-howto" href="https://www.google.com/search?q=${encodeURIComponent(m.howTo)}" target="_blank" rel="noopener">How to ↗</a>` : '';
    return `
      <div class="move-row" id="moveRow-${i}">
        <div class="move-left">
          <div class="move-title">${escapeHtml(m.title)}</div>
          <div class="move-detail">${escapeHtml(m.detail || '')}</div>
          ${howto}
        </div>
        <div class="move-right">
          <div class="move-mini-timer mono" id="moveTimer-${i}">${display}</div>
          <div class="move-tap" id="moveTap-${i}" onclick="toggleMoveDone(${i})"></div>
        </div>
      </div>`;
  }).join('');

  renderPhaseDots();
  document.getElementById('phaseNextBtn').textContent =
    (phaseState.phaseIndex === phaseState.activePhases.length - 1) ? 'Finish' : 'Next phase →';
}

function fmtSec(s){
  const m = Math.floor(s/60), sec = s%60;
  return m > 0 ? `${m}:${pad(sec)}` : `${sec}s`;
}

function toggleMoveDone(i){
  const phase = phaseState.activePhases[phaseState.phaseIndex];
  const move = phase.moves[i];
  const row = document.getElementById('moveRow-' + i);
  const isDone = row.classList.contains('done');

  if (isDone) {
    // un-done: stop any running timer
    if (phaseState.moveTimers[i]) { clearInterval(phaseState.moveTimers[i].interval); delete phaseState.moveTimers[i]; }
    row.classList.remove('done');
    document.getElementById('moveTimer-' + i).textContent = move.type === 'timer' ? fmtSec(move.seconds) : (move.count + '×');
    return;
  }

  if (move.type === 'timer' && !phaseState.moveTimers[i]) {
    // start an inline countdown for this move; marks done automatically when it hits 0
    let remaining = move.seconds;
    const timerEl = document.getElementById('moveTimer-' + i);
    const interval = setInterval(() => {
      remaining--;
      if (remaining <= 0) {
        clearInterval(interval);
        timerEl.textContent = 'Done';
        row.classList.add('done');
        if (navigator.vibrate) navigator.vibrate(80);
        return;
      }
      timerEl.textContent = fmtSec(remaining);
    }, 1000);
    phaseState.moveTimers[i] = { interval };
    return; // don't mark done yet — wait for the countdown, or let them tap again to force it
  }

  row.classList.add('done');
}

function renderPhaseDots(){
  const dots = phaseState.activePhases.map((_, i) => {
    if (i < phaseState.phaseIndex) return '<div class="phase-dot past"></div>';
    if (i === phaseState.phaseIndex) return '<div class="phase-dot current"></div>';
    return '<div class="phase-dot"></div>';
  }).join('');
  document.getElementById('phaseDots').innerHTML = dots;
}

function nextPhase(){
  Object.values(phaseState.moveTimers).forEach(t => clearInterval(t.interval));
  if (phaseState.phaseIndex < phaseState.activePhases.length - 1) {
    phaseState.phaseIndex++;
    renderPhase();
  } else {
    finishPhaseRoutine();
  }
}

function finishPhaseRoutine(){
  const log = ensureTodayLog();
  if (!log.doneBlockIds.includes(phaseState.routine.id)) {
    log.doneBlockIds.push(phaseState.routine.id);
  }
  saveState();
  closePlayer();
  renderToday();
}

function renderPlayerStep(){
  clearInterval(playerState.timerInterval);
  const r = playerState.routine;
  const step = r.steps[playerState.stepIndex];

  document.getElementById('playerProgress').textContent = `${playerState.stepIndex+1} / ${r.steps.length}`;
  document.getElementById('stepLabel').textContent = r.name;
  document.getElementById('stepTitle').textContent = step.title;
  document.getElementById('stepDetail').textContent = step.detail || '';

  const howToLink = document.getElementById('howToLink');
  if (step.howTo) {
    howToLink.style.display = 'inline-block';
    howToLink.href = 'https://www.google.com/search?q=' + encodeURIComponent(step.howTo);
  } else {
    howToLink.style.display = 'none';
  }

  const ringWrap = document.getElementById('timerRingWrap');
  const repsDisplay = document.getElementById('repsDisplay');

  if (step.type === 'timer'){
    ringWrap.style.display = 'flex';
    repsDisplay.style.display = 'none';
    playerState.total = effectiveSeconds(step);
    playerState.remaining = playerState.total;
    playerState.paused = false;
    document.getElementById('pauseBtn').textContent = 'Pause';
    updateRing();
    playerState.timerInterval = setInterval(tickTimer, 1000);
  } else {
    ringWrap.style.display = 'none';
    repsDisplay.style.display = 'block';
    repsDisplay.textContent = step.count;
  }
}

function updateRing(){
  const circumference = 2 * Math.PI * 98;
  const pct = playerState.remaining / playerState.total;
  const fg = document.getElementById('ringFg');
  fg.style.strokeDasharray = circumference;
  fg.style.strokeDashoffset = circumference * (1 - pct);
  const m = Math.floor(playerState.remaining / 60);
  const s = playerState.remaining % 60;
  document.getElementById('timerNum').textContent = `${m}:${pad(s)}`;
}

function tickTimer(){
  if (playerState.paused) return;
  playerState.remaining--;
  if (playerState.remaining <= 0){
    clearInterval(playerState.timerInterval);
    if (navigator.vibrate) navigator.vibrate([100,50,100]);
    nextStep();
    return;
  }
  updateRing();
}

function togglePause(){
  playerState.paused = !playerState.paused;
  document.getElementById('pauseBtn').textContent = playerState.paused ? 'Resume' : 'Pause';
}

function nextStep(){
  clearInterval(playerState.timerInterval);
  const r = playerState.routine;
  if (playerState.stepIndex < r.steps.length - 1){
    playerState.stepIndex++;
    renderPlayerStep();
  } else {
    finishRoutine();
  }
}

function finishRoutine(){
  clearInterval(playerState.timerInterval);
  if (!playerState.isHourly && playerState.routine.id){
    const log = ensureTodayLog();
    if (!log.doneBlockIds.includes(playerState.routine.id)){
      log.doneBlockIds.push(playerState.routine.id);
    }
    saveState();
  }
  closePlayer();
  renderToday();
}

function closePlayer(){
  clearInterval(playerState.timerInterval);
  Object.values(phaseState.moveTimers || {}).forEach(t => clearInterval(t.interval));
  document.getElementById('player').classList.remove('active');
}

// ===================================================================
// AD-HOC ADD (meetings/activities) + recurring → permanent suggestion
// ===================================================================
let adhocKind = 'meeting';
function selectKind(k){
  adhocKind = k;
  document.querySelectorAll('#kindChips .chip').forEach(c => c.classList.toggle('sel', c.dataset.kind === k));
}
function openAddAdhoc(fromMorning){
  closeMorning();
  document.getElementById('adhocName').value = '';
  document.getElementById('adhocStart').value = '';
  document.getElementById('adhocDur').value = '';
  selectKind('meeting');
  document.getElementById('adhocModal').classList.add('active');
}
function closeAdhocModal(){
  document.getElementById('adhocModal').classList.remove('active');
}
function saveAdhoc(){
  const name = document.getElementById('adhocName').value.trim();
  const start = document.getElementById('adhocStart').value;
  const dur = parseInt(document.getElementById('adhocDur').value, 10) || null;
  if (!name || !start) return;

  const log = ensureTodayLog();
  log.adhoc.push({ id: 'a-' + Date.now(), name, start, dur, kind: adhocKind, acknowledged: false });

  // track recurrence to suggest making it permanent
  const key = (name.toLowerCase() + '|' + start).trim();
  state.recurringCandidates[key] = (state.recurringCandidates[key] || 0) + 1;

  saveState();
  closeAdhocModal();
  renderToday();

  if (state.recurringCandidates[key] === 3) {
    setTimeout(() => {
      if (confirm(`"${name}" has come up 3 times at this time. Add it as a permanent routine block?`)) {
        state.routines.push({
          id: 'r-' + Date.now(), name, time: start,
          lengthMin: dur || 15, color: 'sage', steps: []
        });
        saveState();
      }
    }, 300);
  }
}

// ===================================================================
// HOURLY TOGGLE
// ===================================================================
function toggleHourly(){
  state.hourlyOn = !state.hourlyOn;
  document.getElementById('hourlyToggle').classList.toggle('on', state.hourlyOn);
  saveState();
  scheduleHourlyCheck();
}

// ===================================================================
// MORNING CHECK-IN
// ===================================================================
function maybeShowMorningPrompt(){
  const today = todayKey();
  if (state.lastMorningPromptDate === today) return;
  const hour = new Date().getHours();
  if (hour < 5 || hour > 11) return; // only prompt in the morning window
  state.lastMorningPromptDate = today;
  saveState();
  document.getElementById('morningDate').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  document.getElementById('morningModal').classList.add('active');
}
function closeMorning(){
  document.getElementById('morningModal').classList.remove('active');
}

// ===================================================================
// PROGRESS VIEW
// ===================================================================
function renderProgress(){
  const days = [];
  for (let i = 6; i >= 0; i--){
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.getFullYear() + '-' + pad(d.getMonth()+1) + '-' + pad(d.getDate());
    const entry = state.log[key];
    const hit = entry && entry.doneBlockIds.length >= Math.ceil(state.routines.length / 2);
    days.push(hit);
  }
  document.getElementById('weekSummary').innerHTML = `
    <div class="streak-row">${days.map(h => `<div class="streak-dot ${h ? 'hit' : ''}"></div>`).join('')}</div>
    <div class="block-sub" style="margin-top:8px;">Filled dot = at least half your blocks done that day.</div>
  `;
  const prog = TOWEL_PROGRESSION.find(t => t.week === state.towelWeek) || TOWEL_PROGRESSION[0];
  document.getElementById('towelWeekLabel').textContent = 'Week ' + state.towelWeek;
  document.getElementById('towelDurLabel').textContent = 'Target: ' + prog.label;
}
function bumpTowelWeek(){
  state.towelWeek = Math.min(3, state.towelWeek + 1);
  saveState();
  renderProgress();
}

// ===================================================================
// NOTIFICATIONS + HOURLY SCHEDULING
// ===================================================================
let hourlyTimeout = null;
function requestNotifPermission(){
  if ('Notification' in window && Notification.permission === 'default'){
    Notification.requestPermission();
  }
}
function notify(title, body){
  if ('Notification' in window && Notification.permission === 'granted'){
    try { new Notification(title, { body }); } catch(e){}
  }
}
function scheduleHourlyCheck(){
  clearTimeout(hourlyTimeout);
  if (!state.hourlyOn) return;
  hourlyTimeout = setTimeout(() => {
    const h = new Date().getHours();
    if (h >= 8 && h <= 17) {
      notify('Stand. Stretch. Breathe.', 'Quick 30-second reset — tap to start.');
    }
    scheduleHourlyCheck();
  }, 60 * 60 * 1000);
}

function checkScheduledBlocks(){
  const nm = nowMinutes();
  state.routines.forEach(r => {
    const bMin = timeToMinutes(r.time);
    if (Math.abs(bMin - nm) === 0) {
      notify(r.name, 'Time for your movement block — tap to start.');
    }
  });
}

// ===================================================================
// INIT
// ===================================================================
async function init(){
  await loadState();
  updateClock();
  setInterval(updateClock, 1000 * 15);
  setInterval(renderToday, 1000 * 30);
  setInterval(checkScheduledBlocks, 1000 * 60);

  document.getElementById('hourlyToggle').classList.toggle('on', state.hourlyOn);
  renderToday();
  scheduleHourlyCheck();
  maybeShowMorningPrompt();
  requestNotifPermission();

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(()=>{});
  }
}

init();
