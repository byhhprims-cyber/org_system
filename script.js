/* ============================================================
   LUMINARY — script.js
   ============================================================
   SECTIONS:
   1.  CLOUD CONFIG  ← PASTE YOUR KEYS HERE
   2.  STATE VARIABLES
   3.  CLOUD STORAGE — editable text helpers
   4.  PAGE ROUTING ENGINE
   5.  EXIT MODAL
   6.  PAGE 3 — YES TRAP
   7.  PAGE 5 — OPTION SELECTION
   8.  PAGE 7 — TIME PICKER
   9.  PAGE 8 — DATE PICKER
   10. PAGE 9 — SUMMARY
   11. PAGE 10 — RESTART / EXIT
   12. ADMIN MODE — toggle, editable sync, image swap
   13. ADMIN LOG PANEL
   14. KEYBOARD HOOKS
   15. INIT
   ============================================================ */


/* ============================================================
   1. CLOUD CONFIG
   ── Sign up free at jsonbin.io
   ── Create a Bin with content: { "content": {}, "images": {} }
   ── Paste your Bin ID and API Key below
   ── NOTE: Use a DIFFERENT Bin from System 2 if both are active
   ============================================================ */
const BIN_ID  = '6a283cbaf5f4af5e29d2e28f';
const API_KEY = '$2a$10$w1pOFXjzZPo9PdXwBjHareB6fV9NHn7igiLkpFFpzE2W3vjbWRgKu';
const BIN_URL = `https://api.jsonbin.io/v3/b/${BIN_ID}`;


/* ============================================================
   2. STATE VARIABLES
   ============================================================ */
let currentPage    = 1;
let selectedOption = null;
let selectedTime   = '';
let selectedDate   = '';
let p7BackRoute    = 5;
let noCount        = 0;
let adminMode      = false;
let eKeyHeld       = false;
let adminPanelOpen = false;
let cloudContent   = {};   // in-memory mirror of cloud text
let cloudImages    = {};   // in-memory mirror of cloud images

let tHour   = 12;
let tMinute = 0;
let tAmPm   = 'AM';

const OPTIONS = [
  { defaultSrc: 'https://images.unsplash.com/photo-1518199266791-5375a83190b7?w=400&q=80', label: 'The Rose'  },
  { defaultSrc: 'https://images.unsplash.com/photo-1532767153582-b1a0e5145009?w=400&q=80', label: 'The Moon'  },
  { defaultSrc: 'https://images.unsplash.com/photo-1419242902214-272b3f66ee7a?w=400&q=80', label: 'The Stars' }
];

const EDITABLE_IDS = [
  'p1-heading','p1-body',
  'p2-heading','p2-body',
  'p3-question',
  'p4-heading','p4-body',
  'p5-heading','opt-label-0','opt-label-1','opt-label-2',
  'p5b-heading','p5b-body',
  'p6-heading','p6-question',
  'p7-heading','p7-body','p7-input-label',
  'p8-heading','p8-body',
  'p9-heading',
  'p10-heading','p10-body','p10-try-label',
  'exit-heading','exit-body',
  'exit-modal-text'
];


/* ============================================================
   3. CLOUD STORAGE — EDITABLE TEXT + IMAGES
   ============================================================ */

function keysReady() {
  return BIN_ID  !== 'PASTE_YOUR_BIN_ID_HERE'
      && API_KEY !== 'PASTE_YOUR_API_KEY_HERE';
}

/* Load everything from cloud and apply to DOM */
async function loadFromCloud() {
  if (!keysReady()) {
    console.warn('JSONBin keys not set — using default text.');
    return;
  }
  try {
    const res  = await fetch(BIN_URL + '/latest', {
      headers: { 'X-Master-Key': API_KEY }
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();

    cloudContent = (json.record && json.record.content) ? json.record.content : {};
    cloudImages  = (json.record && json.record.images)  ? json.record.images  : {};

    // Apply saved text
    EDITABLE_IDS.forEach(id => {
      const el = document.getElementById(id);
      if (el && cloudContent[id] !== undefined) {
        el.innerHTML = cloudContent[id];
      }
    });

    // Apply saved images
    for (let i = 0; i < 3; i++) {
      if (cloudImages[i]) {
        const img = document.getElementById('opt-img-' + i);
        if (img) img.src = cloudImages[i];
      }
    }

  } catch (err) {
    console.error('Cloud load error:', err);
  }
}

/* Save a single text element to cloud */
async function saveTextToCloud(id) {
  if (!keysReady()) return;
  const el = document.getElementById(id);
  if (!el) return;
  cloudContent[id] = el.innerHTML;
  await pushCloudData();
}

/* Save an image URL to cloud */
async function saveImageToCloud(index, url) {
  if (!keysReady()) return;
  cloudImages[index] = url;
  await pushCloudData();
}

/* Write the full current state back to the bin */
async function pushCloudData() {
  try {
    await fetch(BIN_URL, {
      method  : 'PUT',
      headers : {
        'Content-Type' : 'application/json',
        'X-Master-Key' : API_KEY
      },
      body: JSON.stringify({
        content : cloudContent,
        images  : cloudImages
      })
    });
  } catch (err) {
    console.error('Cloud save error:', err);
  }
}


/* ============================================================
   4. PAGE ROUTING ENGINE
   ============================================================ */
function goTo(pageId) {
  const fromEl = document.getElementById('p' + currentPage);
  const toEl   = document.getElementById('p' + pageId);
  if (!toEl) return;

  if (fromEl) fromEl.classList.remove('active');
  toEl.classList.add('active');
  currentPage = pageId;

  if (pageId === 3)  { noCount = 0; resetTrap(); }
  if (pageId === 6)  { buildConfirmation(); }
  if (pageId === 9)  { buildSummary(); }

  updateAdminLog();
  syncEditability();
}


/* ============================================================
   5. EXIT MODAL
   ============================================================ */
function showExitModal() {
  document.getElementById('exit-modal').classList.add('open');
}
function closeExitModal() {
  document.getElementById('exit-modal').classList.remove('open');
}
function confirmExit() {
  closeExitModal();
  goTo(1);
}


/* ============================================================
   6. PAGE 3 — YES TRAP
   ============================================================ */
const TRAP_HINTS = [
  '',
  'Are you really sure about that…?',
  'Hmm. Perhaps reconsider.',
  'The Yes button is calling to you…',
  'It only grows stronger.',
  'Resistance is fading…',
  'Just. Click. Yes.',
  'Inevitable.',
];

function trapYes() {
  noCount = 0;
  resetTrap();
  goTo(4);
}

function trapNo() {
  noCount++;
  const yes  = document.getElementById('yes-btn');
  const no   = document.getElementById('no-btn');
  const hint = document.getElementById('trap-hint');

  hint.textContent = TRAP_HINTS[Math.min(noCount, TRAP_HINTS.length - 1)];

  const scale = 1 + noCount * 0.18;
  const glow  = Math.min(10 + noCount * 12, 80);
  const hue   = 278 - noCount * 3;
  const light = Math.min(60 + noCount * 2, 76);
  yes.style.transform  = `scale(${scale})`;
  yes.style.boxShadow  = `0 0 ${glow}px rgba(168,85,247,.88)`;
  yes.style.background = `hsl(${hue},90%,${light}%)`;

  const noScale   = Math.max(1 - noCount * 0.10, 0.28);
  const noOpacity = Math.max(1 - noCount * 0.15, 0.12);
  const noFont    = Math.max(0.875 - noCount * 0.055, 0.42);
  no.style.transform = `scale(${noScale})`;
  no.style.opacity   = noOpacity;
  no.style.fontSize  = noFont + 'rem';

  if (noCount >= 5) no.style.pointerEvents = 'none';
  if (noCount >= 7) no.style.visibility    = 'hidden';
}

function resetTrap() {
  const yes  = document.getElementById('yes-btn');
  const no   = document.getElementById('no-btn');
  const hint = document.getElementById('trap-hint');
  if (yes)  yes.removeAttribute('style');
  if (no)   no.removeAttribute('style');
  if (hint) hint.textContent = '';
}


/* ============================================================
   7. PAGE 5 — OPTION SELECTION
   ============================================================ */
function selectOption(index) {
  selectedOption = index;
  updateAdminLog();
  if (index === 2) {
    goTo('5b');
  } else {
    p7BackRoute = 5;
    goTo(6);
  }
}


/* ============================================================
   8. PAGE 7 — TIME PICKER
   ============================================================ */
function renderClock() {
  const hStr = String(tHour).padStart(2,'0');
  const mStr = String(tMinute).padStart(2,'0');
  const full = `${hStr}:${mStr} ${tAmPm}`;
  const disp = document.getElementById('clock-display');
  const tH   = document.getElementById('t-hour');
  const tM   = document.getElementById('t-minute');
  const tA   = document.getElementById('t-ampm');
  if (disp) disp.textContent = full;
  if (tH)   tH.textContent   = hStr;
  if (tM)   tM.textContent   = mStr;
  if (tA)   tA.textContent   = tAmPm;
}

function adjustTime(unit, dir) {
  if (unit === 'hour')   { tHour   += dir; if (tHour > 12)   tHour = 1;  if (tHour < 1)   tHour = 12; }
  if (unit === 'minute') { tMinute += dir; if (tMinute > 59) tMinute = 0; if (tMinute < 0) tMinute = 59; }
  renderClock();
  pushTimeToNative();
}

function toggleAmPm() {
  tAmPm = tAmPm === 'AM' ? 'PM' : 'AM';
  renderClock();
  pushTimeToNative();
}

function syncTimeFromNative(val) {
  if (!val) return;
  const [h24, m] = val.split(':').map(Number);
  tAmPm   = h24 >= 12 ? 'PM' : 'AM';
  tHour   = h24 % 12 || 12;
  tMinute = m;
  renderClock();
}

function pushTimeToNative() {
  const h24  = tAmPm === 'AM' ? (tHour === 12 ? 0 : tHour) : (tHour === 12 ? 12 : tHour + 12);
  const hStr = String(h24).padStart(2,'0');
  const mStr = String(tMinute).padStart(2,'0');
  const ni = document.getElementById('native-time');
  if (ni) ni.value = `${hStr}:${mStr}`;
}

function getTimeString() {
  return `${String(tHour).padStart(2,'0')}:${String(tMinute).padStart(2,'0')} ${tAmPm}`;
}

function proceedFromP7() {
  selectedTime = getTimeString();
  updateAdminLog();
  goTo(8);
}

function backFromP7() {
  goTo(p7BackRoute);
}


/* ============================================================
   9. PAGE 8 — DATE PICKER
   ============================================================ */
function proceedFromP8() {
  const dateEl = document.getElementById('date-input');
  if (dateEl && dateEl.value) {
    selectedDate = dateEl.value;
    updateAdminLog();
  }
  goTo(9);
}


/* ============================================================
   10. PAGE 9 — SUMMARY
   ============================================================ */
function buildConfirmation() {
  if (selectedOption === null) return;
  const imgEl   = document.getElementById('opt-img-'   + selectedOption);
  const labelEl = document.getElementById('opt-label-' + selectedOption);
  const confImg = document.getElementById('conf-img');
  const confLbl = document.getElementById('conf-opt-label');
  if (confImg && imgEl)   confImg.src         = imgEl.src;
  if (confLbl && labelEl) confLbl.textContent = labelEl.textContent.trim();
}

function buildSummary() {
  if (selectedOption !== null) {
    const imgEl   = document.getElementById('opt-img-'   + selectedOption);
    const labelEl = document.getElementById('opt-label-' + selectedOption);
    const sumImg  = document.getElementById('summary-img');
    const sumCh   = document.getElementById('sum-choice');
    if (sumImg && imgEl)   sumImg.src        = imgEl.src;
    if (sumCh  && labelEl) sumCh.textContent = labelEl.textContent.trim();
  }
  const sumTime = document.getElementById('sum-time');
  const sumDate = document.getElementById('sum-date');
  if (sumTime) sumTime.textContent = selectedTime || '—';
  if (sumDate) sumDate.textContent = selectedDate ? formatDate(selectedDate) : '—';
}

function backFromP9() {
  p7BackRoute = 6;
  goTo(7);
}

function formatDate(str) {
  if (!str) return '—';
  const [y, m, d] = str.split('-');
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${months[parseInt(m,10)-1]} ${parseInt(d,10)}, ${y}`;
}


/* ============================================================
   11. PAGE 10 — RESTART / EXIT
   ============================================================ */
function restartAll() {
  selectedOption = null;
  selectedTime   = '';
  selectedDate   = '';
  noCount        = 0;
  p7BackRoute    = 5;
  tHour = 12; tMinute = 0; tAmPm = 'AM';
  const dateEl = document.getElementById('date-input');
  const timeEl = document.getElementById('native-time');
  if (dateEl) dateEl.value = '';
  if (timeEl) timeEl.value = '';
  renderClock();
  resetTrap();
  updateAdminLog();
  goTo(1);
}

function exitSystem() {
  goTo('exit');
}


/* ============================================================
   12. ADMIN MODE — toggle, editable sync, image swap
   ============================================================ */
function toggleAdminMode() {
  adminMode = !adminMode;
  document.body.classList.toggle('admin-mode', adminMode);
  syncEditability();
  if (adminMode) attachImageSwapListeners();
  else           detachImageSwapListeners();
}

function syncEditability() {
  EDITABLE_IDS.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (adminMode) {
      el.contentEditable = 'true';
      /* Debounce — save 800ms after admin stops typing */
      let saveTimer = null;
      el.addEventListener('input', () => {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => saveTextToCloud(id), 800);
      });
    } else {
      el.contentEditable = 'false';
    }
  });
}

function attachImageSwapListeners() {
  for (let i = 0; i < 3; i++) {
    const frame = document.getElementById('img-frame-' + i);
    if (frame) {
      frame.dataset.adminIndex = i;
      frame.addEventListener('click', adminImageClick);
      frame.classList.add('admin-img-hover');
    }
  }
}
function detachImageSwapListeners() {
  for (let i = 0; i < 3; i++) {
    const frame = document.getElementById('img-frame-' + i);
    if (frame) {
      frame.removeEventListener('click', adminImageClick);
      frame.classList.remove('admin-img-hover');
    }
  }
}
function adminImageClick() {
  if (!adminMode) return;
  const idx = parseInt(this.dataset.adminIndex, 10);
  const cur = document.getElementById('opt-img-' + idx);
  const url = prompt('Paste a new image URL for Option ' + (idx + 1) + ':', cur ? cur.src : '');
  if (url && url.trim()) {
    const trimmed = url.trim();
    if (cur) cur.src = trimmed;
    saveImageToCloud(idx, trimmed);
  }
}


/* ============================================================
   13. ADMIN LOG PANEL
   ============================================================ */
function toggleAdminPanel() {
  adminPanelOpen = !adminPanelOpen;
  const panel = document.getElementById('admin-log-panel');
  if (panel) panel.classList.toggle('open', adminPanelOpen);
}

function updateAdminLog() {
  const logChoice = document.getElementById('log-choice');
  const logTime   = document.getElementById('log-time');
  const logDate   = document.getElementById('log-date');
  const logPage   = document.getElementById('log-page');

  if (logChoice) {
    if (selectedOption !== null) {
      const labelEl = document.getElementById('opt-label-' + selectedOption);
      logChoice.textContent = labelEl
        ? `Option ${selectedOption + 1} — ${labelEl.textContent.trim()}`
        : `Option ${selectedOption + 1}`;
    } else {
      logChoice.textContent = '—';
    }
  }
  if (logTime) logTime.textContent = selectedTime || '—';
  if (logDate) logDate.textContent = selectedDate ? formatDate(selectedDate) : '—';
  if (logPage) logPage.textContent = currentPage;
}

function clearLog() {
  selectedOption = null;
  selectedTime   = '';
  selectedDate   = '';
  updateAdminLog();
}


/* ============================================================
   14. KEYBOARD HOOKS
   ============================================================ */
document.addEventListener('keydown', e => {
  if ((e.key === 'e' || e.key === 'E') && !eKeyHeld) {
    const tag = document.activeElement ? document.activeElement.tagName : '';
    const ce  = document.activeElement ? document.activeElement.contentEditable : 'false';
    if (tag === 'TEXTAREA' || tag === 'INPUT' || ce === 'true') return;
    eKeyHeld = true;
    toggleAdminMode();
  }
});
document.addEventListener('keyup', e => {
  if (e.key === 'e' || e.key === 'E') eKeyHeld = false;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target && e.target.contentEditable === 'true') {
    e.preventDefault();
    document.execCommand('insertLineBreak');
  }
});


/* ============================================================
   15. INIT
   ============================================================ */
(async function init() {
  await loadFromCloud();    // fetch latest content from cloud first
  renderClock();
  syncEditability();
  updateAdminLog();
  const dateEl = document.getElementById('date-input');
  if (dateEl) dateEl.min = new Date().toISOString().split('T')[0];
  const p1 = document.getElementById('p1');
  if (p1) p1.classList.add('active');
})();