import { playBeadTap, playPreparedSound, playSound, prepareSound } from './audio.js';
import { animateWoodStrike } from './wood-strike.js';
import { deleteEntry, history as journal, prefix, read, record, write } from './storage.js';

const el = id => document.getElementById(id);
const number = new Intl.NumberFormat('vi-VN');
const dated = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });
const tabs = [...document.querySelectorAll('.practice-nav a')];
let active;

// Lần chuỗi
const malaInitial = { total: 0, goal: 108, session: null };
const malaPanel = el('lan-chuoi');
const fullscreenButton = el('mala-fullscreen');
let fullscreenPending = false;
const malaExpanded = () => document.fullscreenElement === malaPanel || malaPanel.hasAttribute('data-mala-expanded');
function updateFullscreenButton() {
  const expanded = malaExpanded();
  fullscreenButton.setAttribute('aria-pressed', String(expanded));
  fullscreenButton.textContent = expanded ? 'Thu nhỏ' : 'Toàn màn hình';
}
async function exitMalaFullscreen() {
  malaPanel.removeAttribute('data-mala-expanded');
  if (document.fullscreenElement === malaPanel) await document.exitFullscreen();
  updateFullscreenButton();
}
fullscreenButton.onclick = async () => {
  if (fullscreenPending) return;
  if (malaExpanded()) {
    await exitMalaFullscreen().catch(updateFullscreenButton);
    return;
  }
  fullscreenPending = true;
  try {
    if (!malaPanel.requestFullscreen || !document.fullscreenEnabled) throw new Error('Fullscreen unavailable');
    await malaPanel.requestFullscreen();
    if (active !== 'lan-chuoi') await exitMalaFullscreen();
  } catch {
    if (active === 'lan-chuoi') malaPanel.setAttribute('data-mala-expanded', '');
  } finally {
    fullscreenPending = false;
    updateFullscreenButton();
  }
};
document.addEventListener('fullscreenchange', updateFullscreenButton);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && malaPanel.hasAttribute('data-mala-expanded')) {
    void exitMalaFullscreen();
    fullscreenButton.focus();
  }
});
const beadVolume = el('mala-volume');
const volumePanel = el('mala-volume-panel');
const volumeToggle = el('mala-volume-toggle');
function displayBeadVolume() {
  el('mala-volume-value').value = beadVolume.value + '%';
}
function setVolumePanel(open) {
  volumePanel.hidden = !open;
  volumeToggle.setAttribute('aria-expanded', String(open));
  if (open) beadVolume.focus();
}

volumeToggle.onclick = () => setVolumePanel(volumePanel.hidden);
volumePanel.onkeydown = event => {
  if (event.key !== 'Escape') return;
  event.stopPropagation();
  setVolumePanel(false);
  volumeToggle.focus();
};
document.addEventListener('pointerdown', event => {
  if (!volumePanel.hidden && !volumePanel.contains(event.target) && !volumeToggle.contains(event.target)) {
    setVolumePanel(false);
  }
});
beadVolume.oninput = () => {
  write('mala-volume', Number(beadVolume.value));
  displayBeadVolume();
};

function renderMala() {
  const { total, goal } = read('mala', malaInitial);
  const position = total % goal || (total > 0 ? goal : 0);
  el('mala-result').textContent = `${position} / ${goal} hạt · ${number.format(Math.floor(total / goal))} vòng`;
  el('mala-goal').value = goal;
  el('mala-sound').checked = read('mala-sound', true);
  beadVolume.value = read('mala-volume', 50);
  displayBeadVolume();
  el('mala-reset').disabled = total === 0;
}
function advanceMala() {
  const state = read('mala', malaInitial);
  state.session ??= crypto.randomUUID();
  state.total++;
  if (state.total % state.goal === 0) {
    let id = 'mala-' + state.session + '-' + (state.total / state.goal);
    // A round deleted from history has a tombstone.
    if (read('entry:' + id, null)?.deletedAt) id += '-' + crypto.randomUUID();
    record('mala', { count: state.goal }, id);
  }
  write('mala', state);
  renderMala();
}
const bead = el('bead');
const strand = bead.querySelector('.mala-strand');
const beads = [...strand.children];
const reduceBeadMotion = matchMedia('(prefers-reduced-motion: reduce)');
const swipeThreshold = 30;
const beadScales = [1, .7, .59, .49, .39];
let beadPitch = 1;
let beadStep = 0;
let beadPosition = 0;
let beadGesture;
let beadMotion;
let suppressBeadClick = false;

function positionBeads(position) {
  beadPosition = position;
  const loop = beads.length;
  for (const [index, element] of beads.entries()) {
    // Beads wrap beyond the visible ends, retaining their wood grain as they pass the center.
    const slot = (((index + position + .5) % loop) + loop) % loop - loop / 2;
    const distance = Math.abs(slot);
    element.style.opacity = Math.max(0, Math.min(1, (3.8 - distance) / .8));
    const lower = Math.min(3, Math.floor(distance));
    const blend = Math.min(1, distance - lower);
    const scale = beadScales[lower] + (beadScales[lower + 1] - beadScales[lower]) * blend;
    element.style.transform = `translate(-50%, -50%) translateY(${slot * beadPitch}px) scale(${scale}) rotate(${slot * 9}deg)`;
  }
}

function measureStrand() {
  beadPitch = Math.max(1, strand.clientHeight / 7);
  positionBeads(beadPosition);
}
new ResizeObserver(measureStrand).observe(strand);
measureStrand();

function settleBeads() {
  cancelAnimationFrame(beadMotion);
  if (reduceBeadMotion.matches || beadPosition === beadStep) {
    positionBeads(beadStep);
    return;
  }
  const target = beadStep;
  const remaining = target - beadPosition;
  const start = target - Math.sign(remaining) * Math.min(2, Math.abs(remaining));
  const duration = Math.min(260, 90 + 145 * Math.abs(target - start));
  const started = performance.now();
  const tick = now => {
    const t = Math.min(1, Math.max(0, (now - started) / duration));
    positionBeads(target + (start - target) * (1 - t) ** 3);
    if (t < 1) beadMotion = requestAnimationFrame(tick);
  };
  beadMotion = requestAnimationFrame(tick);
}

function countBead(direction = -1) {
  beadStep += direction;
  if (el('mala-sound').checked) void playBeadTap(Number(beadVolume.value) / 50).catch(() => {});
  advanceMala();
  settleBeads();
}

bead.onpointerdown = event => {
  if (!event.isPrimary || event.button !== 0) return;
  suppressBeadClick = false;
  if (!strand.contains(event.target)) return;
  cancelAnimationFrame(beadMotion);
  beadGesture = { id: event.pointerId, x: event.clientX, y: event.clientY, start: beadPosition };
  bead.setPointerCapture(event.pointerId);
};
bead.onpointermove = event => {
  if (beadGesture?.id !== event.pointerId) return;
  const delta = event.clientY - beadGesture.y;
  const horizontal = Math.abs(event.clientX - beadGesture.x);
  if (Math.max(horizontal, Math.abs(delta)) > 8) suppressBeadClick = true;
  if (reduceBeadMotion.matches) return;
  const movement = Math.abs(delta) > horizontal ? delta / beadPitch : 0;
  const position = beadGesture.start + movement;
  positionBeads(Math.max(beadStep - 1, Math.min(beadStep + 1, position)));
};
bead.onpointerup = event => {
  if (beadGesture?.id !== event.pointerId) return;
  const { x, y } = beadGesture;
  beadGesture = undefined;
  const delta = event.clientY - y;
  const horizontal = Math.abs(event.clientX - x);
  if (Math.max(horizontal, Math.abs(delta)) > 8) suppressBeadClick = true;
  if (Math.abs(delta) >= swipeThreshold && Math.abs(delta) > horizontal) {
    countBead(Math.sign(delta));
  } else {
    settleBeads();
  }
};
function cancelBeadGesture(event) {
  if (beadGesture?.id !== event.pointerId) return;
  beadGesture = undefined;
  settleBeads();
}
bead.onpointercancel = cancelBeadGesture;
bead.onlostpointercapture = cancelBeadGesture;
bead.onclick = event => {
  if (!suppressBeadClick || event.detail === 0) countBead();
};
el('mala-sound').onchange = () => write('mala-sound', el('mala-sound').checked);
el('mala-reset').onclick = () => {
  if (confirm('Đặt lại số hạt và số vòng đang đếm?')) {
    write('mala', { ...malaInitial, goal: Number(el('mala-goal').value) });
    renderMala();
  }
};
el('mala-goal').onchange = () => {
  const state = read('mala', malaInitial);
  if (!state.total || confirm('Đổi số hạt mỗi vòng sẽ đặt lại bộ đếm hiện tại. Bạn có muốn tiếp tục?')) {
    write('mala', { ...malaInitial, goal: Number(el('mala-goal').value) });
  }
  renderMala();
};

// Niệm Phật
const chantInitial = { name: 'a-di-da', gap: 2200, counts: {} };
const chantNames = Object.fromEntries([...el('chant-choice').options].map(option => [option.value, option.text]));
const chantStatus = message => { el('chant-status').textContent = message; };
let chanting;
let chantPause;
function renderChant() {
  const state = read('chant', chantInitial);
  el('chant-choice').value = state.name;
  el('chant-gap').value = state.gap;
  el('chant-words').textContent = chantNames[state.name];
  const count = state.counts[state.name] || 0;
  el('chant-reps').textContent = number.format(count) + ' lượt trong phiên';
  el('chant-save').disabled = count === 0;
  el('chant-toggle').textContent = chanting ? 'Dừng phát' : 'Phát câu niệm';
}
function stopChant() {
  chanting?.abort();
  chanting = undefined;
  clearTimeout(chantPause);
  renderChant();
}
function countChant(name) {
  const state = read('chant', chantInitial);
  state.counts[name] = (state.counts[name] || 0) + 1;
  write('chant', state);
  renderChant();
}
async function chantOnce(control, name) {
  try {
    if (!await playSound(name, control.signal)) return;
    countChant(name);
    const { gap } = read('chant', chantInitial);
    chantPause = setTimeout(() => chantOnce(control, name), gap);
  } catch {
    if (control.signal.aborted) return;
    stopChant();
    chantStatus('Không phát được âm thanh. Bạn có thể thử lại hoặc chọn Tự niệm +1.');
  }
}
el('chant-toggle').onclick = () => {
  if (chanting) {
    stopChant();
    chantStatus('Đã dừng phát.');
  } else {
    chanting = new AbortController();
    renderChant();
    chantStatus('Đang phát câu niệm.');
    void chantOnce(chanting, read('chant', chantInitial).name);
  }
};
el('chant-choice').onchange = () => {
  const name = el('chant-choice').value;
  stopChant();
  write('chant', { ...read('chant', chantInitial), name });
  chantStatus('Âm thanh dùng giọng tổng hợp tiếng Việt.');
  renderChant();
};
el('chant-gap').onchange = () => write('chant', { ...read('chant', chantInitial), gap: Number(el('chant-gap').value) });
el('chant-count').onclick = () => countChant(read('chant', chantInitial).name);
el('chant-save').onclick = () => {
  stopChant();
  const state = read('chant', chantInitial);
  const count = state.counts[state.name];
  if (!count) return;
  record('chant', { selection: state.name, count });
  delete state.counts[state.name];
  write('chant', state);
  chantStatus('Đã ghi phiên niệm.');
  renderChant();
};

// Chuông mõ
const woodModel = el('wood-model');
const woodTempo = el('wood-tempo');
const woodTempoValue = el('wood-tempo-value');
const woodToggle = el('wood-auto');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let woodScene;
let drawWoodPose;
let woodPose = 0;
let woodTimer;
let woodBeatStarted;
let woodAuto;
let woodManual;
let woodQueue = Promise.resolve();
let bellStrike;

function setSoundStatus(message) { el('sound-status').textContent = message; }

function loadWoodScene() {
  woodScene ??= import('./wood-scene.js').then(({ mountWoodScene }) => {
    drawWoodPose = mountWoodScene(woodModel);
    drawWoodPose(woodPose);
  }).catch(() => woodModel.setAttribute('data-wood-fallback', ''));
}

function setWoodPose(pose) {
  woodPose = pose;
  drawWoodPose?.(pose);
  woodModel.toggleAttribute('data-wood-impact', pose === 1);
}

function stopWood() {
  clearTimeout(woodTimer);
  woodTimer = undefined;
  woodAuto?.abort();
  woodAuto = undefined;
  woodToggle.textContent = 'Bật nhịp mõ';
}

function queueWoodStrike(control, onSwing) {
  const { signal } = control;
  // Preparing here unlocks Web Audio during the original click or key press.
  const sound = prepareSound('mo').catch(() => null);
  woodQueue = woodQueue.then(async () => {
    if (signal.aborted) return false;
    const buffer = await sound;
    if (signal.aborted) return false;
    if (!buffer) throw new Error('Wood sound unavailable');
    const hit = () => { void playPreparedSound(buffer, signal); };
    onSwing?.(performance.now());
    if (reducedMotion.matches) {
      hit();
      return true;
    }
    return animateWoodStrike(setWoodPose, hit, signal);
  }).catch(() => {
    if (!signal.aborted) {
      if (control === woodAuto) stopWood();
      setSoundStatus('Không phát được tiếng mõ. Hãy thử lại.');
    }
    return false;
  });
  return woodQueue;
}

function scheduleWoodBeat(control) {
  clearTimeout(woodTimer);
  const next = woodBeatStarted + 60000 / woodTempo.valueAsNumber;
  woodTimer = setTimeout(() => {
    woodTimer = undefined;
    void woodBeat(control);
  }, Math.max(0, next - performance.now()));
}

async function woodBeat(control) {
  if (await queueWoodStrike(control, time => { woodBeatStarted = time; }) && !control.signal.aborted) {
    scheduleWoodBeat(control);
  }
}

el('bell').onclick = () => {
  if (!woodAuto) setSoundStatus('');
  bellStrike?.abort();
  const { signal } = bellStrike = new AbortController();
  void playSound('chuong', signal).catch(() => {
    if (!signal.aborted) setSoundStatus('Không phát được tiếng chuông. Hãy thử lại.');
  });
};
el('wood').onclick = () => {
  if (!woodAuto) setSoundStatus('');
  woodManual ??= new AbortController();
  void queueWoodStrike(woodManual);
};
woodToggle.onclick = () => {
  if (woodAuto) {
    stopWood();
    setSoundStatus('Đã dừng nhịp mõ.');
  } else {
    woodAuto = new AbortController();
    woodToggle.textContent = 'Dừng nhịp mõ';
    setSoundStatus('Đang gõ mõ tự động.');
    void woodBeat(woodAuto);
  }
};
function renderWoodTempo() {
  const label = number.format(woodTempo.valueAsNumber) + ' nhịp/phút';
  woodTempoValue.textContent = label;
  woodTempo.setAttribute('aria-valuetext', label);
}
woodTempo.value = read('wood-tempo', woodTempo.defaultValue);
renderWoodTempo();
woodTempo.oninput = () => {
  renderWoodTempo();
  if (woodTimer !== undefined) scheduleWoodBeat(woodAuto);
};
woodTempo.onchange = () => write('wood-tempo', woodTempo.valueAsNumber);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  woodManual?.abort();
  woodManual = undefined;
  if (woodAuto) {
    stopWood();
    setSoundStatus('Đã dừng nhịp mõ.');
  }
});

// Tụng kinh
const sutraInitial = { selection: 'chu-dai-bi', size: 'normal', positions: {} };
let scriptures;
let loadingScriptures = false;
function renderSutra(newEntry = false) {
  if (!scriptures) return;
  const state = read('sutra', sutraInitial);
  const entry = scriptures.find(item => item.id === state.selection) || scriptures[0];
  const position = Math.min(state.positions[entry.id] ?? 0, entry.verses.length - 1);
  el('sutra-choice').value = entry.id;
  el('sutra-size').value = state.size;
  el('tung-kinh').toggleAttribute('data-large', state.size === 'large');
  el('sutra-opening').textContent = position === 0 ? entry.opening || '' : '';
  el('sutra-verse').textContent = entry.verses[position];
  el('sutra-position').textContent = `Câu ${position + 1} / ${entry.verses.length} · ${entry.title}`;
  el('sutra-prev').disabled = position === 0;
  el('sutra-next').textContent = position === entry.verses.length - 1 ? 'Hoàn tất lượt tụng' : 'Câu tiếp';
  if (!newEntry) return;
  el('sutra-full').open = false;
  el('sutra-verses').replaceChildren(...entry.verses.map(verse => {
    const li = document.createElement('li');
    li.textContent = verse;
    return li;
  }));
  for (const [element, url] of [[el('sutra-source'), entry.source], [el('sutra-article'), entry.article]]) {
    element.hidden = !url;
    if (url) element.href = url;
  }
}
async function loadScriptures() {
  if (scriptures || loadingScriptures) return;
  loadingScriptures = true;
  el('sutra-retry').hidden = true;
  el('sutra-status').textContent = 'Đang tải bài tụng…';
  try {
    const response = await fetch('/api/tu-tap/bai-tung');
    if (!response.ok) throw new Error('Scriptures unavailable');
    const { entries } = await response.json();
    if (!entries?.length) throw new Error('Empty catalog');
    scriptures = entries;
    el('sutra-choice').replaceChildren(...entries.map(entry => new Option(entry.title, entry.id)));
    renderSutra(true);
    el('sutra-body').hidden = false;
    el('sutra-status').textContent = '';
  } catch {
    el('sutra-status').textContent = 'Chưa tải được bài tụng. Kiểm tra kết nối rồi thử lại.';
    el('sutra-retry').hidden = false;
  } finally {
    loadingScriptures = false;
  }
}
function stepSutra(delta) {
  const state = read('sutra', sutraInitial);
  const entry = scriptures.find(item => item.id === el('sutra-choice').value);
  const next = (state.positions[entry.id] || 0) + delta;
  if (next >= entry.verses.length) {
    record('sutra', { selection: entry.id, title: entry.title, count: 1, unit: entry.unit });
    state.positions[entry.id] = 0;
    el('sutra-status').textContent = 'Đã ghi một ' + entry.unit + ' ' + entry.title + '.';
  } else {
    state.positions[entry.id] = Math.max(0, next);
    el('sutra-status').textContent = '';
  }
  write('sutra', state);
  renderSutra();
}
el('sutra-retry').onclick = loadScriptures;
el('sutra-next').onclick = () => stepSutra(1);
el('sutra-prev').onclick = () => stepSutra(-1);
el('sutra-choice').onchange = () => {
  write('sutra', { ...read('sutra', sutraInitial), selection: el('sutra-choice').value });
  el('sutra-status').textContent = '';
  renderSutra(true);
};
el('sutra-size').onchange = () => {
  write('sutra', { ...read('sutra', sutraInitial), size: el('sutra-size').value });
  renderSutra();
};

// Thiền định
const timerInitial = { minutes: 5, bell: true, session: null, deadline: null, remaining: null };
let timerTick;
let bellReady = false;
const timerStatus = message => { el('timer-status').textContent = message; };
function prewarmBell() {
  void prepareSound('chuong').then(() => { bellReady = true; }).catch(() => {
    timerStatus('Chưa tải được chuông. Đồng hồ thiền vẫn chạy.');
  });
}
function updateTimer(play = true) {
  clearTimeout(timerTick);
  const state = read('timer', timerInitial);
  if (state.deadline && state.deadline <= Date.now()) {
    const id = 'timer-' + state.session;
    const previous = read('entry:' + id, null);
    record('meditation', { minutes: state.minutes }, id, state.deadline);
    state.deadline = null;
    state.remaining = 0;
    write('timer', state);
    if (!previous && play && state.bell && bellReady) {
      void playSound('chuong').catch(() => {});
    }
  }
  const remaining = state.deadline ? state.deadline - Date.now() : state.remaining ?? state.minutes * 60000;
  const seconds = Math.ceil(Math.max(0, remaining) / 1000);
  el('timer-clock').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  el('timer-duration').value = state.minutes;
  el('timer-duration').disabled = Boolean(state.session && seconds > 0);
  el('timer-bell').checked = state.bell;
  el('timer-toggle').textContent = state.deadline ? 'Tạm dừng' : state.session && seconds > 0 ? 'Tiếp tục' : 'Bắt đầu thiền';
  if (state.session && seconds === 0) timerStatus('Đã hoàn tất và ghi phiên thiền.');
  if (state.deadline) timerTick = setTimeout(updateTimer, Math.min(250, Math.max(0, remaining)));
}
el('timer-toggle').onclick = () => {
  const state = read('timer', timerInitial);
  if (state.deadline && state.deadline <= Date.now()) {
    updateTimer();
    return;
  }
  timerStatus('');
  if (state.deadline) {
    state.remaining = state.deadline - Date.now();
    state.deadline = null;
    timerStatus('Đã tạm dừng.');
  } else {
    if (!state.remaining) {
      state.session = crypto.randomUUID();
      state.remaining = state.minutes * 60000;
    }
    state.deadline = Date.now() + state.remaining;
    if (state.bell) prewarmBell();
  }
  write('timer', state);
  updateTimer();
};
el('timer-reset').onclick = () => {
  const { minutes, bell } = read('timer', timerInitial);
  write('timer', { ...timerInitial, minutes, bell });
  timerStatus('');
  updateTimer();
};
el('timer-duration').onchange = () => {
  const { bell } = read('timer', timerInitial);
  write('timer', { ...timerInitial, minutes: Number(el('timer-duration').value), bell });
  timerStatus('');
  updateTimer();
};
el('timer-bell').onchange = () => {
  const state = read('timer', timerInitial);
  state.bell = el('timer-bell').checked;
  write('timer', state);
  if (state.bell && state.deadline) prewarmBell();
};

// Nhật ký tu tập
let journalLimit = 20;
const journalStatus = message => { el('journal-status').textContent = message; };
const describeEntry = {
  mala: item => `Lần chuỗi · 1 vòng ${item.count} hạt`,
  chant: item => `Niệm Phật · ${chantNames[item.selection]} · ${item.count} lượt`,
  sutra: item => `Tụng kinh · ${item.title} · ${item.count} ${item.unit}`,
  meditation: item => `Thiền định · ${item.minutes} phút`,
  note: () => 'Ghi chú',
};
function renderJournal() {
  const items = journal().filter(item => !item.deletedAt && Object.hasOwn(describeEntry, item.type));
  el('journal-empty').hidden = Boolean(items.length);
  el('journal-export').disabled = items.length === 0;
  el('journal-more').hidden = items.length <= journalLimit;
  el('journal-list').replaceChildren(...items.slice(0, journalLimit).map(item => {
    const li = document.createElement('li');
    const body = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = describeEntry[item.type](item);
    const time = document.createElement('time');
    time.dateTime = item.createdAt;
    time.textContent = dated.format(new Date(item.createdAt));
    body.append(title, document.createElement('br'), time);
    if (item.type === 'note') {
      const note = document.createElement('p');
      note.textContent = item.text;
      body.append(note);
    }
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Xóa';
    remove.setAttribute('aria-label', 'Xóa ' + title.textContent);
    remove.onclick = () => {
      if (confirm('Xóa mục này khỏi nhật ký trên thiết bị?')) {
        deleteEntry(item.id);
        renderJournal();
        journalStatus('Đã xóa mục nhật ký.');
        el('journal-note').focus();
      }
    };
    li.append(body, remove);
    return li;
  }));
}
el('journal-form').onsubmit = event => {
  event.preventDefault();
  const input = el('journal-note');
  const text = input.value.trim();
  if (!text) {
    journalStatus('Hãy nhập nội dung ghi chú.');
    return;
  }
  record('note', { text });
  input.value = '';
  journalStatus('Đã ghi nhật ký.');
  renderJournal();
};
el('journal-more').onclick = () => {
  journalLimit += 20;
  renderJournal();
};
el('journal-export').onclick = () => {
  const data = { schemaVersion: 1, exportedAt: new Date().toISOString(), entries: journal() };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'nhat-ky-tu-tap.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

function showPanel(id, focus = false) {
  if (id !== 'cac-muc' && !tabs.some(tab => tab.hash === '#' + id)) id = 'lan-chuoi';
  const changed = active !== id;
  if (active && active !== id) {
    if (active === 'niem-phat') {
      stopChant();
      chantStatus('Âm thanh dùng giọng tổng hợp tiếng Việt.');
    }
    if (active === 'chuong-mo') {
      stopWood();
      woodManual?.abort();
      woodManual = undefined;
      bellStrike?.abort();
      setSoundStatus('');
    }
  }
  active = id;
  if (id !== 'lan-chuoi') {
    setVolumePanel(false);
    if (malaExpanded()) void exitMalaFullscreen().catch(updateFullscreenButton);
  }
  document.body.toggleAttribute('data-mala-open', id === 'lan-chuoi');
  for (const tab of tabs) {
    const panel = el(tab.hash.slice(1));
    panel.hidden = panel.id !== active;
    if (panel.hidden) tab.removeAttribute('aria-current');
    else tab.setAttribute('aria-current', 'location');
  }
  if (id === 'chuong-mo') loadWoodScene();
  if (id === 'tung-kinh') void loadScriptures();
  if (id === 'nhat-ky') renderJournal();
  if (focus) {
    if (changed) window.scrollTo(0, 0);
    const target = id === 'cac-muc' ? tabs[0] : el(id).querySelector('h2');
    target.focus({ preventScroll: true });
  }
}
for (const tab of [...tabs, el('mala-exit')]) tab.onclick = event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.hash !== tab.hash) history.pushState(null, '', tab.hash);
  showPanel(tab.hash.slice(1), true);
};
window.addEventListener('hashchange', () => showPanel(location.hash.slice(1), true));
window.addEventListener('pagehide', () => { stopChant(); stopWood(); manualSound?.abort(); });
window.addEventListener('pageshow', () => updateTimer(false));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) updateTimer();
});
window.addEventListener('storage', ({ key }) => {
  if (key && !key.startsWith(prefix)) return;
  renderMala();
  renderChant();
  renderSutra(true);
  updateTimer(false);
  if (active === 'nhat-ky') renderJournal();
});
renderMala();
renderChant();
updateTimer(false);
showPanel(location.hash.slice(1));
