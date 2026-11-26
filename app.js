'use strict';
/* ============ Tiện ích ============ */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const app = $('#app');
const KEY = 'thenho.v1';
const MIN = 60e3, DAY = 864e5;
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const today = () => dayKey(new Date());
const pick = (arr, n) => shuffle(arr).slice(0, n);
const lsGet = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const lsSet = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };

function toast(msg, ms = 1800) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
}
/* ============ Âm thanh hiệu ứng (tổng hợp bằng Web Audio, không cần file) ============ */
const SFX = (() => {
  let ctx = null, noiseBuf = null;
  const ac = () => {
    if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  };
  const vol = () => Math.max(0, Math.min(1, cfg('sound').vol));
  function tone(freq, at, dur, { type = 'sine', gain = .22, to = null, attack = .006 } = {}) {
    const c = ctx, t0 = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(.0002, gain * vol()), t0 + attack);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + dur + .03);
  }
  function whoosh(at, dur, gain, from, to) {
    const c = ctx;
    if (!noiseBuf) { noiseBuf = c.createBuffer(1, c.sampleRate * .5, c.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const t0 = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noiseBuf; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(from, t0); f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(.0001, t0); g.gain.exponentialRampToValueAtTime(gain * vol(), t0 + dur * .3); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    s.connect(f).connect(g).connect(c.destination); s.start(t0); s.stop(t0 + dur + .02);
  }
  const S = {
    tap: () => tone(620, 0, .06, { gain: .12 }),
    flip: () => whoosh(0, .16, .35, 900, 3200),
    correct: () => { tone(660, 0, .12, { type: 'triangle' }); tone(990, .08, .2, { type: 'triangle' }); },
    soft: () => tone(330, 0, .14, { type: 'triangle', gain: .14, to: 260 }),
    wrong: () => { tone(240, 0, .16, { type: 'sawtooth', gain: .09, to: 170 }); tone(170, .13, .24, { type: 'square', gain: .06, to: 120 }); },
    match: () => { tone(784, 0, .09, { type: 'triangle' }); tone(1047, .06, .1, { type: 'triangle' }); tone(1568, .12, .18, { type: 'sine', gain: .14 }); },
    levelUp: n => { const f = 392 * Math.pow(2, Math.min(n, 24) / 12); tone(f, 0, .09, { type: 'square', gain: .07 }); tone(f * 1.5, .07, .14, { type: 'square', gain: .07 }); },
    heart: () => [880, 1109, 1319, 1760].forEach((f, i) => tone(f, i * .06, .14, { type: 'triangle', gain: .14 })),
    tick: () => tone(1400, 0, .035, { type: 'square', gain: .05 }),
    round: () => [523, 659, 784].forEach((f, i) => tone(f, i * .1, .2, { type: 'triangle' })),
    win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .1, .22, { type: 'triangle' })); [784, 1047, 1319].forEach(f => tone(f, .45, .6, { type: 'sine', gain: .1 })); },
    lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, i * .16, .28, { type: 'triangle', gain: .16 }))
  };
  return {
    play(name, ...a) { try { if (!cfg('sound').on || !ac()) return; S[name](...a); } catch (e) { } },
    buzz(p = 60) { try { if (cfg('sound').vibrate && navigator.vibrate) navigator.vibrate(p); } catch (e) { } }
  };
})();

function loadScript(src) {
  return loadScript[src] || (loadScript[src] = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = res;
    s.onerror = () => { delete loadScript[src]; rej(new Error('Không tải được ' + src)); };
    document.head.appendChild(s);
  }));
}

/* ============ Kho ảnh (IndexedDB) ============ */
const IDB = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('thenho-img', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('img');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const run = async (mode, fn) => {
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction('img', mode), r = fn(t.objectStore('img'));
      t.oncomplete = () => res(r && r.result); t.onerror = () => rej(t.error);
    });
  };
  return {
    put: (k, v) => run('readwrite', s => s.put(v, k)), get: k => run('readonly', s => s.get(k)),
    del: k => run('readwrite', s => s.delete(k)), keys: () => run('readonly', s => s.getAllKeys())
  };
})();
const urlCache = new Map();
async function imgURL(id) {
  if (urlCache.has(id)) return urlCache.get(id);
  const b = await IDB.get(id).catch(() => null);
  if (!b) return null;
  const u = URL.createObjectURL(b); urlCache.set(id, u); return u;
}
function hydrate(root = document) {
  $$('img[data-img]:not([data-h])', root).forEach(async im => {
    im.dataset.h = 1;
    const u = await imgURL(im.dataset.img);
    if (u) im.src = u; else im.classList.add('missing');
  });
}
new MutationObserver(() => hydrate(document.body)).observe(document.body, { childList: true, subtree: true });
async function resizeImage(file, max) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const cv = document.createElement('canvas');
  cv.width = Math.round(bmp.width * s); cv.height = Math.round(bmp.height * s);
  cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
  return new Promise(r => cv.toBlob(r, 'image/jpeg', .85));
}
async function storeImage(file, max = 900) {
  const b = await resizeImage(file, max), id = 'img_' + uid();
  await IDB.put(id, b); return id;
}
const imgTag = (id, cls = 'card-img') => id ? `<img data-img="${esc(id)}" class="${cls}" alt="">` : '';
const blobToDataURL = b => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
const dataURLToBlob = u => fetch(u).then(r => r.blob());
function setImageIds(s) { return [s.diagram, ...s.cards.map(c => c.img)].filter(Boolean); }
async function gcImages() { // xóa ảnh không còn được dùng
  try {
    const used = new Set(db.sets.flatMap(setImageIds));
    for (const k of Object.keys(localStorage)) if (k.startsWith('thenho.draft.')) {
      const d = lsGet(k); if (d) [d.diagram, ...(d.cards || []).map(c => c.img)].filter(Boolean).forEach(x => used.add(x));
    }
    const keys = (await IDB.keys()).map(String);
    for (const k of keys) if (k.startsWith('backup:')) { // ảnh trong bản sao lưu cũng phải giữ
      try { JSON.parse(await IDB.get(k)).sets.flatMap(setImageIds).forEach(x => used.add(x)); } catch (e) { }
    }
    for (const k of keys) if (k.startsWith('img_') && !used.has(k)) await IDB.del(k);
  } catch (e) { }
}

/* ============ Dữ liệu ============ */
function newSet(title, desc, pairs) {
  return {
    id: uid(), title, desc, created: Date.now(), updated: Date.now(),
    hist: {}, srs: {}, langTerm: 'auto', langDef: 'auto', bestMatch: null, diagram: null,
    cards: pairs.map(([term, def]) => ({ id: uid(), term, def, starred: false }))
  };
}
function sampleSets() {
  const a = newSet('Từ vựng tiếng Anh cơ bản', 'Chủ đề: đời sống hằng ngày', [
    ['apple', 'quả táo'], ['house', 'ngôi nhà'], ['teacher', 'giáo viên'], ['beautiful', 'xinh đẹp'],
    ['to borrow', 'mượn'], ['library', 'thư viện'], ['weather', 'thời tiết'], ['delicious', 'ngon'],
    ['to remember', 'ghi nhớ'], ['journey', 'chuyến đi, hành trình'], ['friendship', 'tình bạn'], ['knowledge', 'kiến thức']
  ]);
  a.langTerm = 'en-US'; a.langDef = 'vi-VN';
  const b = newSet('Thủ đô các nước', 'Địa lý thế giới', [
    ['Nhật Bản', 'Tokyo'], ['Pháp', 'Paris'], ['Úc', 'Canberra'], ['Canada', 'Ottawa'],
    ['Hàn Quốc', 'Seoul'], ['Thái Lan', 'Bangkok'], ['Brazil', 'Brasília'], ['Ai Cập', 'Cairo']
  ]);
  return [a, b];
}
function migrateSet(s) {
  s.hist = s.hist || {}; s.srs = s.srs || {};
  s.langTerm = s.langTerm || 'auto'; s.langDef = s.langDef || 'auto';
  s.diagram = s.diagram || null;
  s.cards.forEach(c => { c.id = c.id || uid(); });
  if (s.progress) { // phiên bản cũ: 0/1/2
    for (const [id, v] of Object.entries(s.progress)) if (v && !s.hist[id]) s.hist[id] = v >= 2 ? [true, true] : [true];
    delete s.progress;
  }
  return s;
}
function normalizeDB(d) {
  d.stats = d.stats || { days: [] }; d.settings = d.settings || {}; d.folders = d.folders || [];
  if (d.settings.dir && !d.settings.answerWith) d.settings.answerWith = d.settings.dir === 'term' ? 'def' : 'term';
  delete d.settings.dir;
  d.sets.forEach(migrateSet);
  return d;
}
function load() {
  const d = lsGet(KEY);
  if (d && Array.isArray(d.sets)) return normalizeDB(d);
  return normalizeDB({ sets: sampleSets(), fresh: true }); // chưa có dữ liệu (hoặc bị xóa): sẽ thử khôi phục từ bản dự phòng
}
let db = load();
const BOOT_FRESH = !!db.fresh; // bộ nhớ chính trống lúc mở app
function save() {
  db.savedAt = Date.now(); delete db.fresh;
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast('Không lưu được vào bộ nhớ chính, đã lưu vào bản dự phòng'); }
  clearTimeout(save._i); save._i = setTimeout(mirrorDB, 400);
  clearTimeout(save._m); save._m = setTimeout(() => writeReminderMeta(), 1500);
}

/* ===== Chống mất dữ liệu: bản sao trong IndexedDB + bản sao lưu tự động mỗi ngày ===== */
let recoveryChecked = false;
async function mirrorDB() {
  // Không ghi đè bản dự phòng bằng dữ liệu mẫu, và chỉ ghi sau khi đã kiểm tra khôi phục
  if (db.fresh || !recoveryChecked) return;
  try { await IDB.put('meta:db', JSON.stringify(db)); await dailySnapshot(); } catch (e) { }
}
async function dailySnapshot() {
  const k = 'backup:' + today();
  if (dailySnapshot.done === k) return;
  if (!(await IDB.get(k))) {
    await IDB.put(k, JSON.stringify({ at: Date.now(), sets: db.sets, folders: db.folders, stats: db.stats }));
    const keys = (await IDB.keys()).map(String).filter(x => x.startsWith('backup:')).sort();
    for (const old of keys.slice(0, -7)) await IDB.del(old);
  }
  dailySnapshot.done = k;
}
async function listBackups() {
  const out = [];
  for (const k of (await IDB.keys()).map(String).filter(x => x.startsWith('backup:')).sort().reverse()) {
    try { const b = JSON.parse(await IDB.get(k)); out.push({ k, at: b.at, sets: b.sets.length, cards: b.sets.reduce((a, s) => a + s.cards.length, 0) }); } catch (e) { }
  }
  return out;
}
async function restoreBackup(k) {
  const b = JSON.parse(await IDB.get(k));
  await IDB.put('safety:before-restore', JSON.stringify(db)); // phòng khi khôi phục nhầm
  db.sets = b.sets; db.folders = b.folders || []; if (b.stats) db.stats = b.stats;
  normalizeDB(db); save(); renderStreak(); route();
}
async function recoverFromMirror() {
  try {
    const raw = await IDB.get('meta:db');
    const m = raw ? JSON.parse(raw) : null;
    // Bản dự phòng mới hơn (hoặc bộ nhớ chính đã bị xóa) → khôi phục
    if (m && Array.isArray(m.sets) && (BOOT_FRESH || (m.savedAt || 0) > (db.savedAt || 0) + 1000)) {
      db = normalizeDB(m); delete db.fresh;
      try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { }
      renderStreak(); route();
      toast(BOOT_FRESH ? 'Đã khôi phục dữ liệu học từ bản lưu dự phòng' : 'Đã đồng bộ dữ liệu mới nhất từ bản dự phòng', 2600);
    }
  } catch (e) { }
  recoveryChecked = true;
  if (!db.fresh) mirrorDB();
}
async function requestPersist() {
  try { if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch (e) { }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(save._i); mirrorDB(); } });
const getSet = id => db.sets.find(s => s.id === id);

/* Cài đặt có giá trị mặc định */
const DEF = {
  answerWith: 'def',      // 'def' = hiện thuật ngữ, trả lời bằng định nghĩa; 'term' = ngược lại; 'both'
  grading: 'moderate',    // lenient | moderate | strict
  flashMode: 'basic',     // browse | basic | srs
  newPerDay: 20,
  termSort: 'orig',       // orig | az | prog
  suggest: true,
  reminder: { on: false, time: '20:00' },
  sound: { on: true, vol: .7, vibrate: true },
  learn: { goal: 'all', flash: false, mc: true, wr: true, shuffle: true, tts: false, retype: true },
  test: { n: 10, instant: false, tf: true, mc: true, wr: true }
};
function cfg(k) { const v = db.settings[k]; return DEF[k] && typeof DEF[k] === 'object' ? Object.assign({}, DEF[k], v) : (v ?? DEF[k]); }
function setCfg(k, v) { db.settings[k] = v; save(); }

/* Chuỗi ngày học */
function markStudied() {
  const d = today();
  if (!db.stats.days.includes(d)) { db.stats.days.push(d); db.stats.days = db.stats.days.slice(-400); save(); }
  renderStreak();
}
function streak() {
  const days = new Set(db.stats.days); let n = 0; const dt = new Date();
  if (!days.has(dayKey(dt))) dt.setDate(dt.getDate() - 1);
  while (days.has(dayKey(dt))) { n++; dt.setDate(dt.getDate() - 1); }
  return n;
}
function renderStreak() { const n = streak(); $('#streak').textContent = n ? `🔥 ${n}` : ''; }

/* ============ Tiến độ: dựa trên 2 lần trả lời gần nhất ở mọi chế độ (trừ trò chơi) ============ */
const BUCKETS = ['Chưa học', 'Đang học', 'Thành thạo'];
function bucket(set, c) {
  const h = set.hist[c.id];
  if (!h || !h.length) return 0;
  return h.length >= 2 && h[h.length - 1] && h[h.length - 2] ? 2 : 1;
}
function record(set, c, ok) {
  const h = (set.hist[c.id] = set.hist[c.id] || []);
  h.push(!!ok); while (h.length > 2) h.shift();
}
function mastery(set) {
  if (!set.cards.length) return 0;
  return Math.round(set.cards.reduce((a, c) => a + bucket(set, c), 0) / (set.cards.length * 2) * 100);
}

/* ============ Lặp lại ngắt quãng (4 mức: Xem lại / Khó / Ổn / Dễ) ============ */
const STEPS = [1, 10]; // bước học (phút)
const srsCard = (set, c) => set.srs[c.id] || { state: 'new', step: 0, ivl: 0, ease: 2.5, due: 0, reps: 0, lapses: 0 };
function srsNext(s0, g) {
  const s = { ...s0 }, now = Date.now();
  if (s.state === 'review') {
    if (g === 1) { s.lapses++; s.ease = Math.max(1.3, s.ease - .2); s.state = 'relearn'; s.step = 0; s.ivl = Math.max(1, Math.round(s.ivl * .5)); s.due = now + 10 * MIN; }
    else {
      if (g === 2) { s.ivl = Math.max(1, Math.round(s.ivl * 1.2)); s.ease = Math.max(1.3, s.ease - .15); }
      else if (g === 3) s.ivl = Math.max(s.ivl + 1, Math.round(s.ivl * s.ease));
      else { s.ivl = Math.max(s.ivl + 2, Math.round(s.ivl * s.ease * 1.3)); s.ease += .15; }
      s.due = now + s.ivl * DAY;
    }
  } else { // new / learning / relearn
    const learnState = s.state === 'relearn' ? 'relearn' : 'learning';
    if (g === 1) { s.step = 0; s.state = learnState; s.due = now + STEPS[0] * MIN; }
    else if (g === 2) { s.state = learnState; s.due = now + 5 * MIN; }
    else if (g === 3) {
      if (s.step + 1 < STEPS.length) { s.step++; s.state = learnState; s.due = now + STEPS[s.step] * MIN; }
      else { s.state = 'review'; s.ivl = s.ivl || 1; s.due = now + s.ivl * DAY; }
    } else { s.state = 'review'; s.ivl = Math.max(4, s.ivl || 0); s.due = now + s.ivl * DAY; }
  }
  s.reps++;
  return s;
}
function fmtIvl(ms) {
  const m = Math.round(ms / MIN);
  if (m < 60) return `${Math.max(1, m)} phút`;
  const h = Math.round(m / 60); if (h < 24) return `${h} giờ`;
  const d = Math.round(ms / DAY); if (d < 30) return `${d} ngày`;
  const mo = Math.round(d / 30); if (mo < 12) return `${mo} tháng`;
  return `${(d / 365).toFixed(1)} năm`;
}
function srsDayState(set) {
  if (!set.srsDay || set.srsDay.date !== today()) set.srsDay = { date: today(), newSeen: 0 };
  return set.srsDay;
}
function srsPlan(set, cards) {
  const end = new Date(); end.setHours(23, 59, 59, 999);
  const due = cards.filter(c => { const s = set.srs[c.id]; return s && s.state !== 'new' && s.due <= end.getTime(); })
    .sort((a, b) => set.srs[a.id].due - set.srs[b.id].due);
  const fresh = cards.filter(c => !set.srs[c.id] || set.srs[c.id].state === 'new');
  const st = set.srsDay && set.srsDay.date === today() ? set.srsDay.newSeen : 0;
  return { due, fresh: fresh.slice(0, Math.max(0, cfg('newPerDay') - st)) };
}
function nextDue(set, cards) {
  const ds = cards.map(c => set.srs[c.id]).filter(s => s && s.state !== 'new').map(s => s.due);
  return ds.length ? Math.min(...ds) : null;
}

/* ============ Hướng hỏi / đáp ============ */
// aw = 'def': hỏi thuật ngữ, trả lời định nghĩa. aw = 'term': hỏi định nghĩa, trả lời thuật ngữ.
const qa = (c, aw) => aw === 'term'
  ? { p: c.def, a: c.term, pSide: 'def', aSide: 'term' }
  : { p: c.term, a: c.def, pSide: 'term', aSide: 'def' };
const pickDir = aw => aw === 'both' ? (Math.random() < .5 ? 'def' : 'term') : aw;
const sideName = side => side === 'term' ? 'Thuật ngữ' : 'Định nghĩa';

/* ============ Sơ đồ & ảnh đi kèm mặt định nghĩa ============ */
function diagramHTML(set, hlId, { labels = false, small = false, editable = false } = {}) {
  if (!set.diagram) return '';
  const pins = set.cards.filter(c => c.pin);
  return `<div class="diagram ${small ? 'small' : ''} ${editable ? 'editable' : ''}">
    <img data-img="${esc(set.diagram)}" alt="Sơ đồ" draggable="false">
    ${pins.map(c => `<span class="pin ${c.id === hlId ? 'hl' : ''}" style="left:${c.pin.x}%;top:${c.pin.y}%" data-pin="${c.id}">${labels ? `<em>${esc(c.term)}</em>` : ''}</span>`).join('')}
  </div>`;
}
// Ảnh và vị trí trên sơ đồ được hiển thị cùng mặt định nghĩa
const defExtras = (set, c) => (c.img ? imgTag(c.img, 'face-img') : '') + (c.pin && set.diagram ? diagramHTML(set, c.id, { small: true }) : '');

/* ============ Ngôn ngữ & phát âm ============ */
const LANGS = [['auto', 'Tự nhận diện'], ['vi-VN', 'Tiếng Việt'], ['en-US', 'Tiếng Anh'], ['ja-JP', 'Tiếng Nhật'], ['ko-KR', 'Tiếng Hàn'],
['zh-CN', 'Tiếng Trung'], ['fr-FR', 'Tiếng Pháp'], ['de-DE', 'Tiếng Đức'], ['es-ES', 'Tiếng Tây Ban Nha'], ['ru-RU', 'Tiếng Nga'], ['th-TH', 'Tiếng Thái']];
const VI_RE = /[ăâđêôơưáàảãạấầẩẫậắằẳẵặéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/i;
function guessLang(t) {
  if (VI_RE.test(t)) return 'vi-VN';
  if (/[぀-ヿ]/.test(t)) return 'ja-JP';
  if (/[가-힯]/.test(t)) return 'ko-KR';
  if (/[一-鿿]/.test(t)) return 'zh-CN';
  if (/[฀-๿]/.test(t)) return 'th-TH';
  if (/[а-яё]/i.test(t)) return 'ru-RU';
  return 'en-US';
}
function langFor(set, side, text) {
  const l = side === 'term' ? set.langTerm : set.langDef;
  return l && l !== 'auto' ? l : guessLang(text);
}
function speak(text, lang) {
  if (!('speechSynthesis' in window)) return toast('Thiết bị không hỗ trợ đọc');
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang || guessLang(text);
  const v = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-').toLowerCase().startsWith(u.lang.slice(0, 2).toLowerCase()));
  if (v) u.voice = v;
  speechSynthesis.speak(u);
}
const spkBtn = (text, lang) => `<button type="button" class="btn btn-ghost btn-icon spk" data-speak="${esc(text)}" data-lang="${esc(lang || '')}" aria-label="Đọc">🔊</button>`;
document.addEventListener('click', e => {
  const b = e.target.closest('[data-speak]');
  if (b) { e.stopPropagation(); speak(b.dataset.speak, b.dataset.lang); }
});

/* ============ Chấm câu tự luận (3 mức) ============ */
const GRADING = [
  ['lenient', 'Nới lỏng', 'Chấp nhận đáp án đúng ý chính: sai chính tả, thiếu dấu, thiếu bớt từ hay đảo thứ tự từ.'],
  ['moderate', 'Vừa phải', 'Đáp án phải khớp, nhưng chấp nhận lỗi chính tả nhỏ (sai dấu, thiếu chữ cái).'],
  ['strict', 'Chặt chẽ', 'Phải khớp hoàn toàn. Chỉ bỏ qua viết hoa, dấu câu và phần trong ngoặc đơn.']
];
const norm = s => String(s).normalize('NFC').toLowerCase().replace(/\(.*?\)/g, '').replace(/[.,;:!?"'`“”‘’]/g, '').replace(/\s+/g, ' ').trim();
const noMarks = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 99;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0]; dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}
// Kết quả: 'ok' (khớp) | 'close' (chấp nhận nhưng có sai sót) | 'wrong'
function checkAnswer(input, answer, mode = 'moderate') {
  const a = norm(input); if (!a) return 'wrong';
  const vs = [...new Set([answer, ...String(answer).split(/[,;/]/)].map(norm).filter(Boolean))];
  if (vs.includes(a)) return 'ok';
  if (mode === 'strict') return 'wrong';
  const na = noMarks(a);
  for (const v of vs) {
    const nv = noMarks(v);
    if (nv === na) return 'close';
    const tol = nv.length <= 4 ? 0 : nv.length <= 8 ? 1 : 2;
    if (lev(na, nv) <= tol) return 'close';
  }
  if (mode === 'lenient') {
    const ta = new Set(na.split(' '));
    for (const v of vs) {
      const nv = noMarks(v), tv = nv.split(' ').filter(w => w.length > 1);
      if (tv.length && tv.filter(w => ta.has(w)).length / tv.length >= .6) return 'close';
      if (na.length >= 3 && nv.includes(na) && na.length >= nv.length * .5) return 'close';
    }
  }
  return 'wrong';
}

/* ============ Thành phần giao diện dùng chung ============ */
const segHTML = (name, opts, val) => `<div class="seg" data-seg="${name}">${opts.map(([v, t]) => `<button type="button" data-v="${v}" class="${v === val ? 'on' : ''}">${t}</button>`).join('')}</div>`;
function bindSeg(root, name, cb) {
  const s = $(`[data-seg="${name}"]`, root); if (!s) return;
  $$('button', s).forEach(b => b.onclick = () => { $$('button', s).forEach(x => x.classList.toggle('on', x === b)); cb(b.dataset.v); });
}
const AW_OPTS = [['def', 'Định nghĩa'], ['term', 'Thuật ngữ'], ['both', 'Cả hai']];
const gradingHTML = () => `<div class="radios">${GRADING.map(([v, t, d]) => `
  <label class="radio"><input type="radio" name="grading" value="${v}" ${cfg('grading') === v ? 'checked' : ''}>
  <span><b>${t}</b><span class="small muted">${d}</span></span></label>`).join('')}</div>`;
function bindGrading(root) { $$('input[name=grading]', root).forEach(r => r.onchange = () => setCfg('grading', r.value)); }

function sheet(title, html, onMount, onClose) {
  const bg = document.createElement('div'); bg.className = 'sheet-bg';
  bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="row sheet-head"><h2 style="margin:0">${esc(title)}</h2><span class="spacer"></span>
    <button type="button" class="btn btn-ghost btn-icon" data-close aria-label="Đóng">✕</button></div>${html}</div>`;
  document.body.appendChild(bg);
  let closed = false;
  const close = () => { if (closed) return; closed = true; bg.remove(); onClose && onClose(); };
  bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) close(); });
  onMount && onMount(bg, close);
  return close;
}
function askText(title, label, value, okText, cb) {
  sheet(title, `<form class="ask-form" autocomplete="off"><label class="small muted">${esc(label)}</label>
      <input class="input" name="v" value="${esc(value)}" maxlength="80" style="margin-top:6px">
      <button class="btn btn-primary" style="width:100%;margin-top:12px">${esc(okText)}</button></form>`,
    (el, close) => {
      const inp = $('input', el); setTimeout(() => { inp.focus(); inp.select(); }, 60);
      $('form', el).onsubmit = e => { e.preventDefault(); const v = inp.value.trim(); if (!v) return toast('Hãy nhập tên'); close(); cb(v); };
    });
}

function mcOptions(set, c, aw) {
  const ans = x => qa(x, aw).a;
  const seen = new Set([ans(c)]); const opts = [c];
  for (const o of shuffle(set.cards)) {
    if (opts.length >= 4) break;
    if (o.id !== c.id && !seen.has(ans(o))) { seen.add(ans(o)); opts.push(o); }
  }
  return shuffle(opts);
}

// Gắn chạm/vuốt cho thẻ
function attachCard(el, { onTap, onLeft, onRight }) {
  let x0 = null, dx = 0, moved = false;
  el.addEventListener('click', e => { if (!moved && !e.target.closest('[data-speak]')) onTap(); });
  el.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; dx = 0; moved = false; el.style.transition = 'none'; }, { passive: true });
  el.addEventListener('touchmove', e => {
    if (x0 === null) return;
    dx = e.touches[0].clientX - x0; if (Math.abs(dx) > 8) moved = true;
    el.style.transform = `translateX(${dx}px) rotate(${dx / 25}deg)${el.classList.contains('flipped') ? ' rotateY(180deg)' : ''}`;
    el.classList.toggle('swipe-right', !!onRight && dx > 60); el.classList.toggle('swipe-left', !!onLeft && dx < -60);
  }, { passive: true });
  el.addEventListener('touchend', () => {
    el.style.transition = ''; el.style.transform = ''; el.classList.remove('swipe-left', 'swipe-right');
    const d = dx; x0 = null; dx = 0;
    if (d > 90 && onRight) onRight(); else if (d < -90 && onLeft) onLeft();
    setTimeout(() => moved = false, 50);
  });
}

/* ============ Router ============ */
let cleanup = null;
function route() {
  if (cleanup) { cleanup(); cleanup = null; }
  $$('.sheet-bg').forEach(x => x.remove());
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  const [, view = '', id, extra] = location.hash.slice(1).split('/');
  const study = ['flash', 'learn', 'test', 'match', 'memory', 'tower'].includes(view);
  document.body.classList.toggle('study', study);
  $$('.tabbar a').forEach(a => a.classList.toggle('on', a.dataset.tab === (view === 'folder' ? 'library' : view || 'home')));
  window.scrollTo(0, 0);
  if (view === 'library') return viewLibrary(id);
  if (view === 'folder') return viewFolder(id);
  const set = id && id !== 'new' ? getSet(id) : null;
  if (id && id !== 'new' && !set) { location.hash = '#/'; return; }
  switch (view) {
    case 'set': return viewSet(set);
    case 'edit': return viewEdit(set);
    case 'flash': return viewFlash(set, extra);
    case 'learn': return viewLearn(set, extra);
    case 'test': return viewTest(set);
    case 'match': return viewMatch(set);
    case 'memory': return viewMemory(set);
    case 'tower': return viewTower(set);
    default: return viewHome();
  }
}
window.addEventListener('hashchange', route);
// Gắn listener sống theo màn hình hiện tại; tự gỡ khi chuyển trang
function on(el, type, fn) {
  el.addEventListener(type, fn);
  const prev = cleanup;
  cleanup = () => { el.removeEventListener(type, fn); prev && prev(); };
}
const onKeys = handler => on(document, 'keydown', handler);

const setCard = s => `
  <a class="card set-card" href="#/set/${s.id}">
    <h3>${esc(s.title)}</h3>
    <div class="row small muted"><span>${s.cards.length} thuật ngữ${s.diagram ? ' · sơ đồ' : ''}</span><span class="spacer"></span><span>${mastery(s)}% thành thạo</span></div>
    <div class="bar"><i style="width:${mastery(s)}%"></i></div>
  </a>`;
const folderCard = f => `
  <a class="card set-card folder-card" href="#/folder/${f.id}">
    <h3>📁 ${esc(f.name)}</h3>
    <div class="small muted">${f.setIds.filter(getSet).length} học phần</div>
  </a>`;
const backLink = (href, label) => `<a class="back-link" href="${href}">‹ ${esc(label)}</a>`;

/* Nút "Tạo" ở thanh dưới: chọn Học phần hoặc Thư mục */
$('.tab-add').addEventListener('click', e => {
  e.preventDefault();
  sheet('Tạo mới', `<div class="choice-list">
      <a class="choice" href="#/edit/new"><b>🗂️ Học phần</b><span class="small muted">Bộ thẻ gồm thuật ngữ và định nghĩa</span></a>
      <button type="button" class="choice" id="newFolder"><b>📁 Thư mục</b><span class="small muted">Gom nhiều học phần theo chủ đề</span></button></div>`,
    (el, close) => {
      $('a.choice', el).onclick = () => close();
      $('#newFolder', el).onclick = () => { close(); createFolder(f => location.hash = `#/folder/${f.id}`); };
    });
});
function createFolder(then) {
  askText('Thư mục mới', 'Tên thư mục', '', 'Tạo thư mục', name => {
    const f = { id: uid(), name, setIds: [], created: Date.now() };
    db.folders.unshift(f); save(); toast('Đã tạo thư mục'); then && then(f);
  });
}

/* ============ Nhắc học ============ */
const studiedToday = () => db.stats.days.includes(today());
const dueTotalToday = () => db.sets.reduce((a, s) => a + srsPlan(s, s.cards).due.length, 0);
function reminderDue() {
  const r = cfg('reminder'); if (!r.on || studiedToday()) return false;
  const [h, m] = r.time.split(':').map(Number), now = new Date();
  return now.getHours() * 60 + now.getMinutes() >= h * 60 + m;
}
// Ghi tóm tắt cho service worker (nó không đọc được localStorage)
async function writeReminderMeta() {
  try {
    const r = cfg('reminder'), [h, m] = r.time.split(':').map(Number);
    const old = (await IDB.get('meta:reminder')) || {};
    await IDB.put('meta:reminder', {
      ...old, enabled: r.on, h, m, due: dueTotalToday(), streak: streak(),
      lastStudied: db.stats.days[db.stats.days.length - 1] || ''
    });
  } catch (e) { }
}
async function setupReminder() {
  const r = cfg('reminder'), msgs = [];
  await writeReminderMeta();
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration().catch(() => null) : null;
  if (!r.on) {
    try { if (reg && reg.periodicSync) await reg.periodicSync.unregister('study-reminder'); } catch (e) { }
    return 'Đã tắt nhắc học.';
  }
  if (!('Notification' in window)) msgs.push('Trình duyệt này không hỗ trợ thông báo.');
  else {
    let p = Notification.permission;
    if (p === 'default') p = await Notification.requestPermission();
    msgs.push(p === 'granted' ? '✓ Đã cho phép thông báo.' : '✗ Thông báo đang bị chặn, hãy cho phép trong cài đặt trang của trình duyệt.');
  }
  try {
    if (reg && 'periodicSync' in reg) {
      const st = await navigator.permissions.query({ name: 'periodic-background-sync' }).catch(() => ({ state: 'denied' }));
      if (st.state === 'granted') {
        await reg.periodicSync.register('study-reminder', { minInterval: 60 * 60 * 1000 });
        msgs.push('✓ Đã bật nhắc chạy nền. Chrome tự quyết định tần suất kiểm tra nên giờ nhắc có thể lệch một chút.');
      } else msgs.push('ℹ Để được nhắc cả khi không mở app, hãy cài app ra màn hình chính (menu ⋮ → Thêm vào màn hình chính).');
    } else msgs.push('ℹ Trình duyệt không hỗ trợ nhắc chạy nền. Hãy dùng “Thêm vào lịch” để chắc chắn được nhắc.');
  } catch (e) { }
  msgs.push('Khi mở app sau giờ nhắc mà chưa học, trang chủ cũng sẽ nhắc bạn.');
  return msgs.join(' ');
}
async function testNotification() {
  if (!('Notification' in window)) return toast('Trình duyệt không hỗ trợ thông báo');
  let p = Notification.permission;
  if (p === 'default') p = await Notification.requestPermission();
  if (p !== 'granted') return toast('Thông báo đang bị chặn');
  const due = dueTotalToday();
  const opts = { body: due ? `Bạn có ${due} thẻ cần ôn hôm nay.` : `Giữ chuỗi học ${streak()} ngày nhé!`, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'study-reminder' };
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration().catch(() => null) : null;
  if (reg) reg.showNotification('Đến giờ ôn bài! 📚', opts); else new Notification('Đến giờ ôn bài! 📚', opts);
}
function downloadICS() {
  const [h, m] = cfg('reminder').time.split(':').map(Number);
  const d = new Date(); d.setHours(h, m, 0, 0); if (d < new Date()) d.setDate(d.getDate() + 1);
  const p = n => String(n).padStart(2, '0');
  const dt = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}T${p(h)}${p(m)}00`;
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//The Nho//Nhac hoc//VI', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT', `UID:thenho-nhac-hoc-${dt}@thenho`, `DTSTAMP:${now}`, `DTSTART:${dt}`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY',
    'SUMMARY:Ôn bài với Thẻ Nhớ 📚', 'DESCRIPTION:Mở Thẻ Nhớ và ôn các thẻ đến hạn hôm nay.',
    'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:Đến giờ ôn bài!', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  a.download = 'nhac-hoc-the-nho.ics'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('Mở file vừa tải để thêm vào ứng dụng Lịch');
}
function openAppSettings() {
  const r = cfg('reminder');
  const snd = cfg('sound');
  sheet('Cài đặt', `
    <h3>Âm thanh</h3>
    <label class="chk"><input type="checkbox" id="sndOn" ${snd.on ? 'checked' : ''}> Âm thanh hiệu ứng</label>
    <label class="chk">🔈 <input type="range" id="sndVol" min="0" max="1" step="0.05" value="${snd.vol}" style="flex:1;accent-color:var(--primary)"> 🔊</label>
    <label class="chk"><input type="checkbox" id="sndVib" ${snd.vibrate ? 'checked' : ''}> Rung khi trả lời sai</label>
    <div class="row"><button type="button" class="btn btn-sm" data-try="correct">✓ Đúng</button><button type="button" class="btn btn-sm" data-try="wrong">✗ Sai</button>
      <button type="button" class="btn btn-sm" data-try="flip">Lật thẻ</button><button type="button" class="btn btn-sm" data-try="win">🏆 Chiến thắng</button></div>
    <h3>Nhắc học mỗi ngày</h3>
    <label class="chk"><input type="checkbox" id="remOn" ${r.on ? 'checked' : ''}> Bật nhắc học</label>
    <label class="chk">Giờ nhắc <input type="time" id="remTime" class="input" value="${r.time}" style="width:130px;margin-left:auto"></label>
    <p class="small muted" id="remStatus" style="margin:6px 0"></p>
    <div class="row"><button type="button" class="btn btn-sm" id="remTest">🔔 Gửi thử thông báo</button>
      <button type="button" class="btn btn-sm" id="remIcs">📅 Thêm vào lịch (.ics)</button></div>
    <p class="small muted">“Thêm vào lịch” tạo sự kiện lặp lại hằng ngày trong ứng dụng Lịch của điện thoại. Đây là cách nhắc chắc chắn nhất.</p>
    <h3>Lặp lại ngắt quãng</h3>
    <label class="chk">Số thẻ mới tối đa mỗi ngày
      <select id="npd2" class="input sel inline" style="margin-left:auto">${[5, 10, 20, 30, 50, 100].map(x => `<option ${x === cfg('newPerDay') ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
    <h3>Dữ liệu & sao lưu</h3>
    <p class="small muted" id="stoInfo">Đang kiểm tra bộ nhớ…</p>
    <div class="row"><button type="button" class="btn btn-sm btn-primary" id="doExport">⬇️ Xuất file sao lưu</button><a class="btn btn-sm" href="#/library" data-close>Nhập file…</a></div>
    <p class="small muted">Lần xuất file gần nhất: <b>${db.lastExport ? new Date(db.lastExport).toLocaleDateString('vi-VN') : 'chưa có'}</b>.
      Nên xuất định kỳ và lưu vào Tệp / iCloud Drive: đây là bản an toàn nhất nếu đổi hoặc mất máy.</p>
    <h3>Bản sao lưu tự động trong máy (7 ngày gần nhất)</h3>
    <div id="bkList" class="small muted">Đang tải…</div>`,
    (el, close) => {
      $('#doExport', el).onclick = exportAll;
      (async () => {
        const txt = [];
        try {
          if (navigator.storage && navigator.storage.persisted) txt.push(await navigator.storage.persisted() ? '✓ Bộ nhớ bền vững: trình duyệt sẽ không tự xóa dữ liệu.' : 'ℹ Bộ nhớ chưa được đánh dấu bền vững.');
          const e = navigator.storage && navigator.storage.estimate && await navigator.storage.estimate();
          if (e) txt.push(`Đang dùng ${(e.usage / 1048576).toFixed(1)} MB.`);
        } catch (e) { }
        if (isIOS() && !isStandalone()) txt.push('⚠ Bạn đang mở trong Safari: hãy “Thêm vào MH chính” và học trong app đã cài để dữ liệu không bị Safari tự xóa.');
        $('#stoInfo', el).textContent = txt.join(' ') || 'Dữ liệu được lưu trên thiết bị này.';
        const bks = await listBackups().catch(() => []);
        $('#bkList', el).innerHTML = bks.length ? bks.map(b => `<div class="row bk"><span>${new Date(b.at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} · ${b.sets} học phần · ${b.cards} thẻ</span>
          <span class="spacer"></span><button type="button" class="btn btn-sm" data-bk="${b.k}">Khôi phục</button></div>`).join('') : 'Chưa có bản sao lưu nào (được tạo tự động mỗi ngày khi bạn học).';
        $$('[data-bk]', el).forEach(btn => btn.onclick = async () => {
          if (!confirm('Thay dữ liệu hiện tại bằng bản sao lưu này? Dữ liệu hiện tại vẫn được giữ lại một bản an toàn.')) return;
          close(); await restoreBackup(btn.dataset.bk); toast('Đã khôi phục bản sao lưu');
        });
      })();
      const st = $('#remStatus', el);
      const apply = async () => {
        setCfg('reminder', { on: $('#remOn', el).checked, time: $('#remTime', el).value || '20:00' });
        st.textContent = await setupReminder();
      };
      $('#remOn', el).onchange = apply; $('#remTime', el).onchange = apply;
      const saveSnd = () => setCfg('sound', { on: $('#sndOn', el).checked, vol: +$('#sndVol', el).value, vibrate: $('#sndVib', el).checked });
      $('#sndOn', el).onchange = () => { saveSnd(); SFX.play('tap'); };
      $('#sndVol', el).onchange = () => { saveSnd(); SFX.play('correct'); };
      $('#sndVib', el).onchange = () => { saveSnd(); SFX.buzz(120); };
      $$('[data-try]', el).forEach(b => b.onclick = () => { SFX.play(b.dataset.try); if (b.dataset.try === 'wrong') SFX.buzz(); });
      $('#remTest', el).onclick = testNotification;
      $('#remIcs', el).onclick = downloadICS;
      $('#npd2', el).onchange = e => setCfg('newPerDay', +e.target.value);
      if (r.on && 'Notification' in window) st.textContent = Notification.permission === 'granted' ? '✓ Thông báo đã được cho phép.' : 'Thông báo chưa được cho phép.';
    }, () => { if (!location.hash.replace('#/', '')) route(); });
}
$('#settingsBtn').addEventListener('click', openAppSettings);

/* ============ Trang chủ: gợi ý & câu đố mỗi ngày ============ */
function recommendations() {
  return db.sets.filter(s => s.cards.length >= 2).map(s => {
    const due = srsPlan(s, s.cards).due.length, m = mastery(s);
    if (due) return { s, score: 1000 + due, why: `📅 ${due} thẻ cần ôn hôm nay`, href: `#/flash/${s.id}/srs` };
    if (s.studied && m < 100) return { s, score: 500 - m, why: `📈 Tiến độ ${m}%, học tiếp nhé`, href: `#/learn/${s.id}` };
    if (!s.studied) return { s, score: 300, why: '✨ Chưa học lần nào', href: `#/learn/${s.id}` };
    return null;
  }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 3);
}
function seededRand(seed) {
  let h = 1779033703 ^ seed.length;
  for (const ch of seed) { h = Math.imul(h ^ ch.charCodeAt(0), 3432918353); h = h << 13 | h >>> 19; }
  return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
function dailyQuiz() { // 5 câu cố định trong ngày, lấy từ các học phần của bạn
  const rnd = seededRand('thenho-' + today());
  const sh = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pool = db.sets.filter(s => new Set(s.cards.map(c => c.def)).size >= 2).flatMap(s => s.cards.map(c => ({ s, c })));
  return sh(pool).slice(0, 5).map(({ s, c }) => {
    const opts = [c], seen = new Set([c.def]);
    for (const o of sh(s.cards)) { if (opts.length >= 4) break; if (!seen.has(o.def)) { seen.add(o.def); opts.push(o); } }
    return { setTitle: s.title, cid: c.id, prompt: c.term, opts: sh(opts).map(o => ({ id: o.id, text: o.def })) };
  });
}
function drawDailyQuiz(box) {
  const quiz = dailyQuiz();
  if (!quiz.length) { box.remove(); return; }
  if (!db.daily || db.daily.date !== today()) db.daily = { date: today(), ans: {} };
  const A = db.daily.ans;
  let qi = quiz.findIndex((_, k) => !A[k]);
  const draw = () => {
    const done = quiz.filter((_, k) => A[k]).length;
    if (done >= quiz.length && qi < 0) {
      const sc = quiz.filter((q, k) => A[k] === q.cid).length;
      box.innerHTML = `<div class="dq-head"><b>🧩 Câu đố hôm nay</b><span class="small muted">Xong</span></div>
        <div class="center"><div class="big">${sc >= 4 ? '🎉' : '💪'}</div><p>Bạn đúng <b>${sc}/${quiz.length}</b> câu. Ngày mai có câu đố mới!</p></div>`;
      return;
    }
    if (qi < 0) qi = 0;
    const q = quiz[qi], a = A[qi];
    box.innerHTML = `<div class="dq-head"><b>🧩 Câu đố hôm nay</b><span class="small muted">${qi + 1} / ${quiz.length}</span></div>
      <div class="small muted">${esc(q.setTitle)}</div>
      <div class="q-prompt" style="margin:4px 0 12px">${esc(q.prompt)}</div>
      <div class="opts">${q.opts.map(o => `<button type="button" class="btn opt ${a ? (o.id === q.cid ? 'correct' : o.id === a ? 'wrong' : '') : ''}" data-id="${o.id}">${esc(o.text)}</button>`).join('')}</div>
      ${a ? `<div class="row" style="margin-top:10px"><b class="${a === q.cid ? 'k' : 'u'}">${a === q.cid ? 'Chính xác! 🎯' : 'Chưa đúng'}</b><span class="spacer"></span>
        <button type="button" class="btn btn-sm btn-primary" id="dqNext">${done >= quiz.length ? 'Xem kết quả' : 'Câu tiếp ›'}</button></div>` : ''}`;
    if (!a) $$('.opt', box).forEach(b => b.onclick = () => {
      A[qi] = b.dataset.id; save();
      if (b.dataset.id === q.cid) SFX.play('correct'); else { SFX.play('wrong'); SFX.buzz(); }
      if (quiz.every((_, k) => A[k])) { markStudied(); setTimeout(() => SFX.play('win'), 350); }
      draw();
    });
    else $('#dqNext', box).onclick = () => { qi = quiz.findIndex((_, k) => !A[k]); draw(); };
  };
  draw();
}

/* ============ Cài app ra màn hình chính ============ */
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (!location.hash.replace(/^#\/?/, '')) route(); });
function installHintHTML() {
  if (isStandalone() || lsGet('thenho.hideInstall')) return '';
  if (isIOS()) return `<div class="card install-hint">
    <b>📲 Cài Thẻ Nhớ lên iPhone để dùng cả khi không có mạng</b>
    <ol class="small"><li>Bấm nút <b>Chia sẻ</b> <span class="ios-share">⬆</span> của Safari.</li>
      <li>Chọn <b>“Thêm vào MH chính”</b> → <b>Thêm</b>.</li>
      <li>Từ nay mở bằng biểu tượng <b>Thẻ Nhớ</b> trên màn hình chính.</li></ol>
    <p class="small muted">Lưu ý: dữ liệu trong Safari và trong app đã cài là <b>riêng biệt</b>. Hãy cài trước rồi tạo học phần trong app
      (nếu đã lỡ tạo trong Safari: Thư viện → Xuất, rồi mở app đã cài → Nhập).</p>
    <button type="button" class="btn btn-sm" id="hideInstall">Đã hiểu</button></div>`;
  if (installEvt) return `<div class="card install-hint row"><span><b>📲 Cài Thẻ Nhớ</b><br><span class="small muted">Mở nhanh như app, dùng không cần mạng.</span></span>
    <span class="spacer"></span><button type="button" class="btn btn-sm btn-primary" id="doInstall">Cài đặt</button></div>`;
  return '';
}
function bindInstallHint() {
  const h = $('#hideInstall'); if (h) h.onclick = () => { lsSet('thenho.hideInstall', 1); $('.install-hint').remove(); };
  const d = $('#doInstall'); if (d) d.onclick = async () => { installEvt.prompt(); await installEvt.userChoice.catch(() => { }); installEvt = null; route(); };
}

/* ============ Trang chủ ============ */
function viewHome() {
  const total = db.sets.reduce((a, s) => a + s.cards.length, 0);
  const mastered = db.sets.reduce((a, s) => a + s.cards.filter(c => bucket(s, c) === 2).length, 0);
  const recs = recommendations();
  const recent = db.sets.slice().sort((a, b) => (b.studied || b.updated) - (a.studied || a.updated)).slice(0, 4);
  app.innerHTML = `
    ${installHintHTML()}
    ${reminderDue() ? `<div class="card remind-banner"><span class="big-ic">⏰</span><span><b>Đến giờ học rồi!</b><br>
      <span class="small muted">${streak() ? `Học hôm nay để giữ chuỗi 🔥 ${streak()} ngày.` : 'Bắt đầu chuỗi ngày học của bạn nào.'}</span></span>
      ${recs[0] ? `<a class="btn btn-sm btn-primary" href="${recs[0].href}" style="margin-left:auto">Học ngay</a>` : ''}</div>` : ''}
    <section class="hero">
      <h1>Chào bạn! 👋</h1>
      <div>Hôm nay học gì nào?</div>
      <div class="stats">
        <div><b>${streak()}</b><span class="small">ngày liên tiếp</span></div>
        <div><b>${total}</b><span class="small">thuật ngữ</span></div>
        <div><b>${mastered}</b><span class="small">thành thạo</span></div>
      </div>
    </section>
    ${recs.length ? `<h2>Gợi ý cho bạn</h2><div class="recs">${recs.map(r => `
      <a class="card rec" href="${r.href}"><b>${esc(r.s.title)}</b><span class="small muted">${r.why}</span></a>`).join('')}</div>` : ''}
    <div class="card daily" id="daily"></div>
    <h2>Học gần đây</h2>
    ${recent.length ? `<div class="grid">${recent.map(setCard).join('')}</div>` : `
      <div class="card empty"><div class="big">🗂️</div><p>Chưa có học phần nào.</p><a class="btn btn-primary" href="#/edit/new">Tạo học phần đầu tiên</a></div>`}
    ${db.sets.length > 4 ? `<p><a href="#/library">Xem tất cả ${db.sets.length} học phần ›</a></p>` : ''}
    ${db.folders.length ? `<h2>Thư mục</h2><div class="grid">${db.folders.slice(0, 4).map(folderCard).join('')}</div>` : ''}`;
  drawDailyQuiz($('#daily'));
  bindInstallHint();
}

/* ============ Thư viện ============ */
async function exportAll() {
  toast('Đang chuẩn bị file…');
  const images = {};
  for (const id of db.sets.flatMap(setImageIds)) {
    const b = await IDB.get(id).catch(() => null);
    if (b) images[id] = await blobToDataURL(b);
  }
  const blob = new Blob([JSON.stringify({ app: 'the-nho', version: 2, sets: db.sets, folders: db.folders, images }, null, 1)], { type: 'application/json' });
  const name = `the-nho-${today()}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  // Trên iPhone: mở bảng Chia sẻ để lưu vào Tệp/iCloud Drive
  if (navigator.canShare && navigator.canShare({ files: [file] }) && /iPhone|iPad|iPod/.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: 'Sao lưu Thẻ Nhớ' }); } catch (e) { if (e.name === 'AbortError') return; }
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  db.lastExport = Date.now(); save();
}
async function importFile(f) {
  const d = JSON.parse(await f.text());
  const sets = (d.sets || []).filter(s => s && s.title && Array.isArray(s.cards));
  const imgMap = {};
  for (const [oldId, url] of Object.entries(d.images || {})) {
    try { const nid = 'img_' + uid(); await IDB.put(nid, await dataURLToBlob(url)); imgMap[oldId] = nid; } catch (e) { }
  }
  const setMap = {};
  sets.forEach(s => {
    const nid = uid(); setMap[s.id] = nid; s.id = nid; migrateSet(s);
    s.diagram = imgMap[s.diagram] || null;
    s.cards.forEach(c => { c.img = imgMap[c.img] || undefined; });
  });
  db.sets.push(...sets);
  for (const fo of d.folders || []) {
    if (!fo || !fo.name) continue;
    db.folders.push({ id: uid(), name: fo.name, created: Date.now(), setIds: (fo.setIds || []).map(x => setMap[x]).filter(Boolean) });
  }
  save();
  return sets.length;
}
function viewLibrary(tab) {
  tab = tab === 'folders' ? 'folders' : 'sets';
  app.innerHTML = `
    <div class="row"><h1>Thư viện</h1><span class="spacer"></span>
      <button class="btn btn-sm" id="exp">Xuất</button>
      <label class="btn btn-sm">Nhập<input type="file" id="imp" accept=".json,application/json" hidden></label>
    </div>
    <div class="tabs"><a href="#/library" class="${tab === 'sets' ? 'on' : ''}">Học phần</a><a href="#/library/folders" class="${tab === 'folders' ? 'on' : ''}">Thư mục</a></div>
    <div id="body"></div>`;
  $('#exp').onclick = exportAll;
  $('#imp').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const n = await importFile(f); toast(`Đã nhập ${n} học phần`); route(); }
    catch (err) { toast('File không hợp lệ'); }
  };
  if (tab === 'folders') {
    $('#body').innerHTML = `<button class="btn" id="nf" style="width:100%;margin-bottom:12px">+ Thư mục mới</button>
      ${db.folders.length ? `<div class="grid">${db.folders.map(folderCard).join('')}</div>` : '<p class="muted center">Chưa có thư mục nào. Thư mục giúp gom các học phần theo chủ đề.</p>'}`;
    $('#nf').onclick = () => createFolder(f => location.hash = `#/folder/${f.id}`);
    return;
  }
  $('#body').innerHTML = `<input class="input search" id="q" type="search" placeholder="Tìm học phần hoặc thuật ngữ…"><div class="grid" id="list"></div>`;
  const draw = () => {
    const q = norm($('#q').value);
    const list = db.sets.filter(s => !q || norm(s.title).includes(q) || s.cards.some(c => norm(c.term + ' ' + c.def).includes(q)));
    $('#list').innerHTML = list.length ? list.map(setCard).join('') : `<p class="muted">Không tìm thấy học phần nào.</p>`;
  };
  $('#q').addEventListener('input', draw); draw();
}

/* ============ Thư mục ============ */
function folderPicker(set) {
  const draw = el => {
    $('.fp-list', el).innerHTML = db.folders.length ? db.folders.map(f => `
      <label class="chk"><input type="checkbox" data-f="${f.id}" ${f.setIds.includes(set.id) ? 'checked' : ''}> 📁 ${esc(f.name)}</label>`).join('')
      : '<p class="small muted">Chưa có thư mục nào.</p>';
  };
  sheet('Lưu vào thư mục', `<div class="fp-list"></div>
    <form class="row" id="fpNew" style="margin-top:10px" autocomplete="off"><input class="input" placeholder="Tên thư mục mới" style="flex:1" maxlength="80"><button class="btn">+ Tạo</button></form>`,
    el => {
      draw(el);
      el.addEventListener('change', e => {
        const f = db.folders.find(x => x.id === e.target.dataset.f); if (!f) return;
        f.setIds = e.target.checked ? [...new Set([...f.setIds, set.id])] : f.setIds.filter(x => x !== set.id);
        save(); toast(e.target.checked ? `Đã lưu vào “${f.name}”` : `Đã bỏ khỏi “${f.name}”`);
      });
      $('#fpNew', el).onsubmit = e => {
        e.preventDefault(); const inp = $('#fpNew input', el), name = inp.value.trim(); if (!name) return;
        db.folders.unshift({ id: uid(), name, setIds: [set.id], created: Date.now() }); save(); inp.value = ''; draw(el);
        toast(`Đã lưu vào “${name}”`);
      };
    });
}
function viewFolder(id) {
  const f = db.folders.find(x => x.id === id);
  if (!f) { location.hash = '#/library/folders'; return; }
  const draw = () => {
    f.setIds = f.setIds.filter(getSet);
    const sets = f.setIds.map(getSet);
    app.innerHTML = `${backLink('#/library/folders', 'Thư mục')}
      <h1>📁 ${esc(f.name)}</h1>
      <div class="row"><span class="muted">${sets.length} học phần</span><span class="spacer"></span>
        <button class="btn btn-sm" id="add">+ Thêm học phần</button>
        <button class="btn btn-sm" id="ren">✏️ Đổi tên</button>
        <button class="btn btn-sm" id="del" aria-label="Xóa thư mục">🗑️</button></div>
      <div class="grid" style="margin-top:12px">${sets.map(setCard).join('') || '<p class="muted">Thư mục trống. Bấm “+ Thêm học phần”.</p>'}</div>`;
    $('#add').onclick = () => sheet('Thêm học phần vào thư mục', db.sets.map(s => `
        <label class="chk"><input type="checkbox" data-s="${s.id}" ${f.setIds.includes(s.id) ? 'checked' : ''}> ${esc(s.title)} <span class="small muted">(${s.cards.length})</span></label>`).join(''),
      el => el.addEventListener('change', e => {
        const sid = e.target.dataset.s; if (!sid) return;
        f.setIds = e.target.checked ? [...f.setIds, sid] : f.setIds.filter(x => x !== sid); save();
      }), draw);
    $('#ren').onclick = () => askText('Đổi tên thư mục', 'Tên thư mục', f.name, 'Lưu', v => { f.name = v; save(); draw(); });
    $('#del').onclick = () => {
      if (!confirm(`Xóa thư mục “${f.name}”? Các học phần bên trong vẫn được giữ lại.`)) return;
      db.folders = db.folders.filter(x => x !== f); save(); location.hash = '#/library/folders'; toast('Đã xóa thư mục');
    };
  };
  draw();
}

/* ============ Chi tiết học phần ============ */
function viewSet(set) {
  let onlyStar = false;
  const draw = () => {
    const m = mastery(set);
    const counts = [0, 1, 2].map(b => set.cards.filter(c => bucket(set, c) === b).length);
    const plan = srsPlan(set, set.cards);
    const sort = cfg('termSort');
    let list = onlyStar ? set.cards.filter(c => c.starred) : set.cards.slice();
    if (sort === 'az') list.sort((a, b) => a.term.localeCompare(b.term, 'vi', { sensitivity: 'base' }));
    if (sort === 'prog') list = [0, 1, 2].flatMap(b => list.filter(c => bucket(set, c) === b));
    const inFolders = db.folders.filter(f => f.setIds.includes(set.id));
    app.innerHTML = `
      ${backLink('#/library', 'Thư viện')}
      ${set.cards.length ? `<div class="carousel" id="car">${set.cards.map(c => `
        <div class="mini-flash"><div class="mf-inner">
          <div class="mf-face front">${esc(c.term)}</div>
          <div class="mf-face back">${defExtras(set, c)}<span>${esc(c.def)}</span></div>
        </div></div>`).join('')}</div>
      <div class="row small muted car-bar"><span id="carPos">1 / ${set.cards.length}</span><span class="spacer"></span>
        <a class="btn btn-ghost btn-icon" href="#/flash/${set.id}/browse" aria-label="Xem toàn màn hình" title="Toàn màn hình">⛶</a></div>` : ''}
      <h1>${esc(set.title)}</h1>
      ${set.desc ? `<div class="muted">${esc(set.desc)}</div>` : ''}
      <div class="row small muted" style="margin-top:6px"><span>${set.cards.length} thuật ngữ</span>
        ${inFolders.map(f => `<a class="pill" href="#/folder/${f.id}">📁 ${esc(f.name)}</a>`).join('')}
        <span class="spacer"></span><span>${m}% thành thạo</span></div>
      <div class="bar"><i style="width:${m}%"></i></div>
      <div class="modes">
        <a class="mode" href="#/flash/${set.id}"><span class="ic">🗂️</span>Thẻ ghi nhớ</a>
        <a class="mode" href="#/learn/${set.id}"><span class="ic">🧠</span>Học</a>
        <a class="mode" href="#/test/${set.id}"><span class="ic">📝</span>Kiểm tra</a>
      </div>
      <a class="card due-card" href="#/flash/${set.id}/srs">
        <span class="big-ic">📅</span>
        <span><b>Lặp lại ngắt quãng hôm nay</b><br><span class="small muted">${plan.due.length} thẻ cần ôn · ${plan.fresh.length} thẻ mới</span></span>
      </a>
      <h2>Trò chơi</h2>
      <div class="games">
        <a class="game" href="#/match/${set.id}"><span class="ic">⚡</span><b>Ghép thẻ</b><span class="small muted">${set.bestMatch ? `Kỷ lục ${(set.bestMatch / 10).toFixed(1)}s` : 'Ghép nhanh nhất'}</span></a>
        <a class="game" href="#/memory/${set.id}"><span class="ic">🃏</span><b>Lật cặp</b><span class="small muted">${set.bestMemory ? `Kỷ lục ${set.bestMemory.moves} lượt` : 'Luyện trí nhớ'}</span></a>
        <a class="game" href="#/tower/${set.id}"><span class="ic">🧗</span><b>Leo tháp</b><span class="small muted">${set.bestTower ? `Kỷ lục tầng ${set.bestTower}` : 'Trả lời thật nhanh'}</span></a>
      </div>
      ${set.diagram ? `<h2>Sơ đồ</h2>${diagramHTML(set, null, { labels: true })}` : ''}
      <h2>Tiến độ của bạn</h2>
      <p class="small muted" style="margin-top:-6px">Dựa trên hai lần gần nhất bạn trả lời mỗi thuật ngữ ở các chế độ học (trừ trò chơi).</p>
      <div class="card buckets">
        ${[0, 1, 2].map(b => `<div class="bucket"><b class="bk bk${b}">${counts[b]}</b><span>${BUCKETS[b]}</span><span class="spacer"></span>
          ${counts[b] ? `<a class="btn btn-sm" href="#/learn/${set.id}/b${b}">Học</a>` : ''}</div>`).join('')}
      </div>
      <div class="row" style="margin-top:20px">
        <h2 style="margin:0">Các thuật ngữ</h2><span class="spacer"></span>
        <a class="btn btn-sm" href="#/edit/${set.id}" aria-label="Sửa học phần" title="Sửa">✏️</a>
        <button class="btn btn-sm" id="fold" aria-label="Lưu vào thư mục">📁</button>
        <button class="btn btn-sm" id="reset" aria-label="Đặt lại tiến độ">↺</button>
        <button class="btn btn-sm" id="del" aria-label="Xóa học phần">🗑️</button>
      </div>
      <div class="row" style="margin-top:10px">
        ${segHTML('sort', [['orig', 'Gốc'], ['az', 'A–Z'], ['prog', 'Tiến độ']], sort)}
        <span class="spacer"></span>
        <button class="btn btn-sm ${onlyStar ? 'btn-primary' : ''}" id="starF" aria-label="Chỉ hiện thẻ gắn sao">★ Gắn sao</button>
      </div>
      <div class="card term-list" style="padding:0;margin-top:10px">
        ${list.map(c => `
          <div class="term">
            <div class="t"><span class="dot bk${bucket(set, c)}" title="${BUCKETS[bucket(set, c)]}"></span>${esc(c.term)}</div>
            <div class="d">${c.img ? imgTag(c.img, 'thumb') : ''}${esc(c.def)}</div>
            <div class="acts row" style="flex-wrap:nowrap;gap:0">
              ${spkBtn(c.term, langFor(set, 'term', c.term))}
              <button class="btn btn-ghost btn-icon star ${c.starred ? 'on' : ''}" data-star="${c.id}" aria-label="Gắn sao">★</button>
            </div>
          </div>`).join('') || `<p class="muted" style="padding:16px">${onlyStar ? 'Chưa có thẻ nào được gắn sao.' : 'Chưa có thuật ngữ.'}</p>`}
      </div>`;
    const car = $('#car');
    if (car) {
      $$('.mini-flash', car).forEach(m => m.onclick = () => { m.classList.toggle('flipped'); SFX.play('flip'); });
      car.addEventListener('scroll', () => {
        const w = car.firstElementChild.offsetWidth + 12;
        $('#carPos').textContent = `${Math.min(set.cards.length, Math.round(car.scrollLeft / w) + 1)} / ${set.cards.length}`;
      }, { passive: true });
    }
    bindSeg(app, 'sort', v => { setCfg('termSort', v); draw(); });
    $('#starF').onclick = () => { onlyStar = !onlyStar; draw(); };
    $$('[data-star]').forEach(b => b.onclick = () => {
      const c = set.cards.find(x => x.id === b.dataset.star); c.starred = !c.starred; save(); draw();
    });
    $('#fold').onclick = () => folderPicker(set);
    $('#del').onclick = () => {
      if (!confirm(`Xóa học phần "${set.title}"? Không thể hoàn tác.`)) return;
      db.sets = db.sets.filter(s => s !== set);
      db.folders.forEach(f => f.setIds = f.setIds.filter(x => x !== set.id));
      save(); gcImages(); location.hash = '#/library'; toast('Đã xóa học phần');
    };
    $('#reset').onclick = () => {
      if (!confirm('Đặt lại toàn bộ tiến độ học (kể cả lịch lặp lại ngắt quãng) của học phần này?')) return;
      set.hist = {}; set.srs = {}; set.srsDay = null; set.learnSess = null; save(); draw(); toast('Đã đặt lại tiến độ');
    };
  };
  draw();
}

/* ============ Gợi ý định nghĩa ============ */
const dictCache = new Map();
async function suggestDefs(term, langTerm) {
  const t = norm(term); if (!t) return [];
  const local = [];
  for (const s of db.sets) for (const c of s.cards) if (norm(c.term) === t && c.def) local.push(c.def);
  const out = [...new Set(local)].slice(0, 3).map(d => ({ d, src: 'Từ học phần của bạn' }));
  const isEn = (langTerm === 'en-US' || (langTerm === 'auto' && guessLang(term) === 'en-US')) && /^[a-z][a-z \-']{0,38}$/i.test(term.trim());
  if (isEn && navigator.onLine) {
    if (!dictCache.has(t)) dictCache.set(t, fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(term.trim().replace(/^to /i, '')))
      .then(r => r.ok ? r.json() : []).then(d => (Array.isArray(d) ? d : []).flatMap(e => e.meanings || [])
        .flatMap(m => (m.definitions || []).slice(0, 1).map(x => `(${m.partOfSpeech}) ${x.definition}`)).slice(0, 3))
      .catch(() => []));
    (await dictCache.get(t)).forEach(d => out.push({ d, src: 'Từ điển tiếng Anh' }));
  }
  return out;
}

/* ============ Quét tài liệu (nhận dạng chữ) ============ */
async function ocrImage(file, langs, onProgress) {
  await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
  const { data } = await window.Tesseract.recognize(file, langs, {
    logger: m => { if (m.status === 'recognizing text') onProgress(Math.round(m.progress * 100)); else onProgress(null, m.status); }
  });
  return data.text;
}
function parseBulk(text, mode) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const out = [];
  if (mode === 'pairs') {
    for (let i = 0; i + 1 < lines.length; i += 2) out.push([lines[i], lines[i + 1]]);
  } else {
    for (const l of lines) {
      const m = l.split(/\t| - | – | — | : |;|=/);
      if (m.length >= 2) out.push([m[0].trim(), m.slice(1).join(', ').trim()]);
    }
  }
  return out.filter(([a, b]) => a && b);
}

/* ============ Tạo / sửa ============ */
function viewEdit(set) {
  const isNew = !set;
  const DKEY = `thenho.draft.${set ? set.id : 'new'}`;
  const fromSet = () => set
    ? { title: set.title, desc: set.desc, langTerm: set.langTerm, langDef: set.langDef, diagram: set.diagram, cards: set.cards.map(c => ({ ...c, pin: c.pin ? { ...c.pin } : undefined })) }
    : { title: '', desc: '', langTerm: 'auto', langDef: 'auto', diagram: null, cards: [0, 1, 2].map(() => ({ id: uid(), term: '', def: '' })) };
  let draft = fromSet();
  const saved = lsGet(DKEY);
  const sameAsDraft = d => JSON.stringify({ ...d, ts: 0 }) === JSON.stringify({ ...draft, ts: 0 });
  const hasDraft = saved && (isNew || saved.ts > set.updated) && !sameAsDraft(saved) &&
    (saved.title || saved.cards.some(c => c.term || c.def));
  let pinTarget = 0;
  const langSel = (id, v) => `<select class="input sel" id="${id}">${LANGS.map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const backHref = isNew ? '#/' : `#/set/${set.id}`;

  app.innerHTML = `
    ${backLink(backHref, isNew ? 'Trang chủ' : 'Quay lại')}
    <h1>${isNew ? 'Tạo học phần mới' : 'Sửa học phần'}</h1>
    ${hasDraft ? `<div class="card draft-banner"><span>📝 Có bản nháp chưa lưu lúc ${new Date(saved.ts).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}.</span>
      <span class="spacer"></span><button class="btn btn-sm btn-primary" id="restore">Khôi phục</button><button class="btn btn-sm" id="discard">Bỏ</button></div>` : ''}
    <div class="card">
      <input class="input" id="title" placeholder="Tiêu đề, ví dụ: Từ vựng IELTS Unit 1" style="font-weight:700;font-size:18px">
      <input class="input" id="desc" placeholder="Mô tả (không bắt buộc)" style="margin-top:8px">
      <div class="lang-row">
        <label class="small">Ngôn ngữ thuật ngữ<span id="ltW"></span></label>
        <label class="small">Ngôn ngữ định nghĩa<span id="ldW"></span></label>
      </div>
      <label class="chk small"><input type="checkbox" id="sugg" ${cfg('suggest') ? 'checked' : ''}> Gợi ý định nghĩa tự động
        <span class="muted">(từ học phần của bạn; từ tiếng Anh tra thêm từ điển trực tuyến)</span></label>
    </div>
    <details class="card" style="margin-top:12px" id="scanBox">
      <summary>📷 Quét tài liệu</summary>
      <p class="small muted">Chụp hoặc chọn ảnh trang sách/vở, chữ nhận dạng được sẽ đưa vào ô “Nhập nhanh” để bạn sửa rồi thêm thẻ. Lần đầu cần mạng để tải bộ nhận dạng.</p>
      <div class="row"><select class="input sel inline" id="ocrLang" style="margin:0">
          <option value="vie+eng">Tiếng Việt + Anh</option><option value="eng">Tiếng Anh</option><option value="vie">Tiếng Việt</option>
          <option value="jpn">Tiếng Nhật</option><option value="kor">Tiếng Hàn</option><option value="chi_sim">Tiếng Trung</option></select>
        <label class="btn btn-sm btn-primary">Chọn ảnh<input type="file" id="ocrIn" accept="image/*" hidden></label></div>
      <div id="ocrStatus" class="small muted" style="margin-top:8px"></div>
    </details>
    <details class="card" style="margin-top:12px" id="bulkBox">
      <summary>📋 Nhập nhanh từ văn bản</summary>
      <div class="row" style="margin:8px 0">${segHTML('bmode', [['sep', 'Mỗi dòng 1 thẻ'], ['pairs', '2 dòng = 1 thẻ']], 'sep')}</div>
      <p class="small muted" id="bhint">Ngăn cách thuật ngữ và định nghĩa bằng Tab, " - ", " : ", "=" hoặc ";".</p>
      <textarea class="input" id="bulk" rows="6" placeholder="apple - quả táo&#10;house - ngôi nhà"></textarea>
      <div class="row" style="margin-top:8px"><button class="btn btn-sm btn-primary" id="doBulk">Thêm các thẻ</button><span class="small muted" id="bcount"></span></div>
    </details>
    <details class="card" style="margin-top:12px" id="diaBox">
      <summary>🗺️ Sơ đồ (gắn thuật ngữ lên ảnh)</summary>
      <p class="small muted">Dùng để học giải phẫu, bản đồ, sơ đồ máy móc… Chọn ảnh, chọn thẻ rồi chạm vào vị trí trên ảnh.</p>
      <div id="diaBody"></div>
    </details>
    <div class="row" style="margin:16px 0 8px"><h2 style="margin:0">Thẻ</h2><span class="spacer"></span>
      <button class="btn btn-sm" id="swap">⇄ Đảo hai cột</button></div>
    <div id="rows"></div>
    <button class="btn" id="add" style="width:100%">+ Thêm thẻ</button>
    <div class="sticky-actions">
      <span class="small muted" id="saveState"></span><span class="spacer"></span>
      <button class="btn" id="cancel">Hủy</button>
      <button class="btn btn-primary" id="save">${isNew ? 'Tạo' : 'Lưu'}</button>
    </div>`;
  const rows = $('#rows');
  const fillHead = () => {
    $('#title').value = draft.title; $('#desc').value = draft.desc || '';
    $('#ltW').innerHTML = langSel('lt', draft.langTerm); $('#ldW').innerHTML = langSel('ld', draft.langDef);
  };

  /* Tự lưu bản nháp */
  let saveT = null;
  const touch = () => {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      lsSet(DKEY, { ...draft, ts: Date.now() });
      const s = $('#saveState'); if (s) s.textContent = '✓ Đã lưu nháp';
    }, 500);
  };
  on(app, 'input', e => {
    if (e.target.id === 'title') draft.title = e.target.value;
    else if (e.target.id === 'desc') draft.desc = e.target.value;
    else return;
    touch();
  });
  on(app, 'change', e => {
    if (e.target.id === 'lt') draft.langTerm = e.target.value;
    else if (e.target.id === 'ld') draft.langDef = e.target.value;
    else return;
    touch();
  });
  if (hasDraft) {
    $('#restore').onclick = () => { draft = saved; delete draft.ts; $('.draft-banner').remove(); fillHead(); drawRows(); drawDiagram(); toast('Đã khôi phục bản nháp'); };
    $('#discard').onclick = () => { lsSet(DKEY, null); $('.draft-banner').remove(); };
  }

  /* Danh sách thẻ */
  function drawRows() {
    rows.innerHTML = draft.cards.map((c, i) => `
      <div class="edit-row" data-i="${i}">
        <div class="er-head">
          <span class="handle" title="Kéo để đổi thứ tự" aria-label="Kéo để đổi thứ tự">⠿</span><span class="n">${i + 1}</span>
          ${c.pin ? '<span class="pill p small">📍 Sơ đồ</span>' : ''}
          <span class="spacer"></span>
          <label class="btn btn-ghost btn-icon" title="Thêm ảnh" aria-label="Thêm ảnh">🖼️<input type="file" accept="image/*" class="imgIn" hidden></label>
          <button type="button" class="btn btn-ghost btn-icon del" aria-label="Xóa thẻ">✕</button>
        </div>
        <div class="er-body">
          <textarea class="input term" rows="1" placeholder="Thuật ngữ">${esc(c.term)}</textarea>
          <div class="def-wrap">
            <textarea class="input def" rows="1" placeholder="Định nghĩa">${esc(c.def)}</textarea>
            ${c.img ? `<div class="img-chip">${imgTag(c.img, 'thumb')}<button type="button" class="btn btn-ghost btn-sm rmImg">Bỏ ảnh</button></div>` : ''}
          </div>
        </div>
        <div class="sugg"></div>
      </div>`).join('');
    $$('textarea', rows).forEach(autoGrow);
  }
  const autoGrow = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; };
  const rowIdx = el => +el.closest('.edit-row').dataset.i;
  rows.addEventListener('input', e => {
    if (!e.target.matches('textarea')) return;
    const c = draft.cards[rowIdx(e.target)];
    if (e.target.classList.contains('term')) c.term = e.target.value; else c.def = e.target.value;
    autoGrow(e.target); touch();
    if (e.target.classList.contains('def')) showSugg(e.target);
  });
  rows.addEventListener('click', e => {
    if (e.target.closest('.del')) { draft.cards.splice(rowIdx(e.target), 1); drawRows(); drawDiagram(); touch(); }
    else if (e.target.closest('.rmImg')) { delete draft.cards[rowIdx(e.target)].img; drawRows(); touch(); }
  });
  rows.addEventListener('change', async e => {
    if (!e.target.classList.contains('imgIn') || !e.target.files[0]) return;
    const i = rowIdx(e.target);
    try { draft.cards[i].img = await storeImage(e.target.files[0], 800); drawRows(); touch(); }
    catch (err) { toast('Không đọc được ảnh'); }
  });

  /* Gợi ý định nghĩa */
  let suggToken = 0;
  async function showSugg(ta) {
    const row = ta.closest('.edit-row'), box = $('.sugg', row), c = draft.cards[rowIdx(ta)];
    box.innerHTML = '';
    if (!cfg('suggest') || !c.term.trim() || c.def.trim()) return;
    const tok = ++suggToken;
    const list = await suggestDefs(c.term, draft.langTerm);
    if (tok !== suggToken || document.activeElement !== ta || !list.length) return;
    box.innerHTML = list.map((s, k) => `<button type="button" class="sugg-chip" data-k="${k}"><span>${esc(s.d)}</span><small>${s.src}</small></button>`).join('');
    $$('.sugg-chip', box).forEach(b => b.addEventListener('pointerdown', ev => {
      ev.preventDefault();
      c.def = list[+b.dataset.k].d; ta.value = c.def; autoGrow(ta); box.innerHTML = ''; touch();
    }));
  }
  rows.addEventListener('focusin', e => { if (e.target.classList.contains('def')) showSugg(e.target); });
  rows.addEventListener('focusout', e => {
    if (!e.target.classList.contains('def')) return;
    const box = $('.sugg', e.target.closest('.edit-row')); setTimeout(() => { if (box) box.innerHTML = ''; }, 150);
  });
  $('#sugg').onchange = e => setCfg('suggest', e.target.checked);

  /* Kéo thả đổi thứ tự */
  rows.addEventListener('pointerdown', e => {
    const h = e.target.closest('.handle'); if (!h) return;
    e.preventDefault();
    const row = h.closest('.edit-row'); row.classList.add('dragging');
    let lastY = e.clientY, scrollTimer = null;
    const autoScroll = () => {
      const v = lastY < 90 ? -12 : lastY > innerHeight - 140 ? 12 : 0;
      if (v) window.scrollBy(0, v);
    };
    scrollTimer = setInterval(autoScroll, 30);
    const move = ev => {
      lastY = ev.clientY;
      const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.edit-row');
      if (!over || over === row || over.parentElement !== rows) return;
      const r = over.getBoundingClientRect();
      rows.insertBefore(row, ev.clientY > r.top + r.height / 2 ? over.nextSibling : over);
    };
    const up = () => {
      clearInterval(scrollTimer);
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      row.classList.remove('dragging');
      const order = $$('.edit-row', rows).map(r => +r.dataset.i);
      if (order.some((v, k) => v !== k)) { draft.cards = order.map(k => draft.cards[k]); touch(); }
      drawRows();
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  });

  $('#add').onclick = () => { draft.cards.push({ id: uid(), term: '', def: '' }); drawRows(); $$('.term', rows).pop().focus(); touch(); };
  $('#swap').onclick = () => {
    draft.cards.forEach(c => [c.term, c.def] = [c.def, c.term]);
    [draft.langTerm, draft.langDef] = [draft.langDef, draft.langTerm];
    fillHead(); drawRows(); touch();
  };

  /* Nhập nhanh */
  let bmode = 'sep';
  const countBulk = () => { const n = parseBulk($('#bulk').value, bmode).length; $('#bcount').textContent = n ? `→ ${n} thẻ` : ''; };
  bindSeg(app, 'bmode', v => {
    bmode = v; countBulk();
    $('#bhint').textContent = v === 'pairs' ? 'Dòng lẻ là thuật ngữ, dòng chẵn ngay sau là định nghĩa (hợp với chữ quét từ bảng 2 cột).' : 'Ngăn cách thuật ngữ và định nghĩa bằng Tab, " - ", " : ", "=" hoặc ";".';
  });
  $('#bulk').addEventListener('input', countBulk);
  $('#doBulk').onclick = () => {
    const pairs = parseBulk($('#bulk').value, bmode);
    if (!pairs.length) return toast('Không tìm thấy cặp thuật ngữ – định nghĩa nào');
    draft.cards = draft.cards.filter(c => c.term.trim() || c.def.trim());
    pairs.forEach(([term, def]) => draft.cards.push({ id: uid(), term, def }));
    $('#bulk').value = ''; countBulk(); drawRows(); touch(); toast(`Đã thêm ${pairs.length} thẻ`);
  };

  /* Quét tài liệu */
  $('#ocrIn').onchange = async e => {
    const f = e.target.files[0]; if (!f) return; e.target.value = '';
    const st = $('#ocrStatus');
    st.textContent = 'Đang tải bộ nhận dạng…';
    try {
      const img = await resizeImage(f, 2000);
      const text = await ocrImage(img, $('#ocrLang').value, (p, s) => { st.textContent = p != null ? `Đang nhận dạng… ${p}%` : `Đang chuẩn bị (${s})…`; });
      const clean = text.split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
      if (!clean) { st.textContent = 'Không nhận dạng được chữ nào. Hãy thử ảnh rõ hơn.'; return; }
      $('#bulkBox').open = true;
      $('#bulk').value = ($('#bulk').value ? $('#bulk').value + '\n' : '') + clean; countBulk();
      st.textContent = `✓ Nhận dạng xong ${clean.split('\n').length} dòng. Kiểm tra lại trong ô “Nhập nhanh” bên dưới.`;
      $('#bulkBox').scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) { st.textContent = 'Không quét được: ' + (err.message || 'lỗi không rõ') + '. Kiểm tra kết nối mạng rồi thử lại.'; }
  };

  /* Sơ đồ */
  function drawDiagram() {
    const body = $('#diaBody');
    if (!draft.diagram) {
      body.innerHTML = `<label class="btn btn-primary btn-sm">Chọn ảnh sơ đồ<input type="file" id="diaIn" accept="image/*" hidden></label>`;
    } else {
      const named = draft.cards.map((c, i) => ({ c, i })).filter(x => x.c.term.trim());
      if (pinTarget >= draft.cards.length) pinTarget = 0;
      body.innerHTML = `
        <div class="row"><label class="small">Thẻ đang gắn:
          <select class="input sel inline" id="pinSel">${named.map(({ c, i }) => `<option value="${i}" ${i === pinTarget ? 'selected' : ''}>${c.pin ? '📍 ' : ''}${esc(c.term)}</option>`).join('')}</select></label>
          <button type="button" class="btn btn-sm" id="rmPin">Bỏ điểm</button></div>
        <p class="small muted">Chạm lên ảnh để đặt vị trí cho thẻ đang chọn. Sau khi đặt sẽ tự chuyển sang thẻ tiếp theo chưa có điểm.</p>
        ${diagramHTML({ diagram: draft.diagram, cards: draft.cards }, draft.cards[pinTarget]?.id, { labels: true, editable: true })}
        <div class="row" style="margin-top:8px"><label class="btn btn-sm">Đổi ảnh<input type="file" id="diaIn" accept="image/*" hidden></label>
          <button type="button" class="btn btn-sm" id="rmDia">Xóa sơ đồ</button></div>`;
      if (!named.length) $('#pinSel').outerHTML = '<span class="muted">(hãy nhập thuật ngữ cho các thẻ trước)</span>';
      $('#pinSel') && ($('#pinSel').onchange = e => { pinTarget = +e.target.value; drawDiagram(); });
      $('#rmPin').onclick = () => { if (draft.cards[pinTarget]) { delete draft.cards[pinTarget].pin; drawDiagram(); drawRows(); touch(); } };
      $('#rmDia').onclick = () => { if (!confirm('Xóa sơ đồ và mọi điểm đã gắn?')) return; draft.diagram = null; draft.cards.forEach(c => delete c.pin); drawDiagram(); drawRows(); touch(); };
      $('.diagram.editable', body).addEventListener('click', e => {
        const c = draft.cards[pinTarget]; if (!c || !c.term.trim()) return toast('Hãy chọn một thẻ có thuật ngữ');
        const r = e.currentTarget.getBoundingClientRect();
        c.pin = { x: +((e.clientX - r.left) / r.width * 100).toFixed(1), y: +((e.clientY - r.top) / r.height * 100).toFixed(1) };
        const nextFree = draft.cards.findIndex((x, i) => i > pinTarget && x.term.trim() && !x.pin);
        if (nextFree >= 0) pinTarget = nextFree;
        drawDiagram(); drawRows(); touch();
      });
    }
    $('#diaIn').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { draft.diagram = await storeImage(f, 1400); $('#diaBox').open = true; drawDiagram(); touch(); }
      catch (err) { toast('Không đọc được ảnh'); }
    };
  }

  $('#cancel').onclick = () => {
    if (!sameAsDraft(fromSet()) && !confirm('Bỏ các thay đổi chưa lưu?')) return;
    clearTimeout(saveT); lsSet(DKEY, null); location.hash = backHref;
  };
  $('#save').onclick = () => {
    const title = draft.title.trim();
    const cards = draft.cards.filter(c => c.term.trim() && c.def.trim()).map(c => ({ ...c, term: c.term.trim(), def: c.def.trim(), starred: !!c.starred }));
    if (!title) { toast('Hãy nhập tiêu đề'); $('#title').focus(); return; }
    if (cards.length < 2) { toast('Cần ít nhất 2 thẻ có đủ thuật ngữ và định nghĩa'); return; }
    const fields = { title, desc: (draft.desc || '').trim(), cards, langTerm: draft.langTerm, langDef: draft.langDef, diagram: draft.diagram, updated: Date.now() };
    clearTimeout(saveT); lsSet(DKEY, null);
    if (isNew) {
      const s = Object.assign(newSet('', '', []), fields);
      db.sets.unshift(s); save(); location.hash = `#/set/${s.id}`; toast('Đã tạo học phần');
    } else {
      Object.assign(set, fields);
      const ids = new Set(cards.map(c => c.id));
      for (const k of ['hist', 'srs']) Object.keys(set[k]).forEach(id => { if (!ids.has(id)) delete set[k][id]; });
      save(); location.hash = `#/set/${set.id}`; toast('Đã lưu');
    }
    gcImages();
  };
  fillHead(); drawRows(); drawDiagram();
}

/* ============ Thẻ ghi nhớ: Duyệt tìm / Phân loại cơ bản / Lặp lại ngắt quãng ============ */
function viewFlash(set, extra) {
  let onlyStar = false, mode = cfg('flashMode');
  const aw = () => cfg('answerWith') === 'term' ? 'term' : 'def';
  const pool = () => onlyStar ? set.cards.filter(c => c.starred) : set.cards;
  const top = (right = '') => `<div class="row">${backLink(`#/set/${set.id}`, set.title)}<span class="spacer"></span>${right}</div>`;
  const sideSeg = () => `<span class="row" style="gap:6px;flex-wrap:nowrap"><span class="small muted">Mặt trước</span>${segHTML('front', [['def', 'Thuật ngữ'], ['term', 'Định nghĩa']], aw())}</span>`;
  const bindSide = redraw => bindSeg(app, 'front', v => { setCfg('answerWith', v); redraw(); });
  const faceHTML = (c, side, text) => `${side === 'def' ? defExtras(set, c) : ''}<span class="face-text">${esc(text)}</span>`;
  const cardHTML = (c, flipped) => {
    const q = qa(c, aw());
    return `<div class="flash-wrap"><div class="flash ${flipped ? 'flipped' : ''}" id="fc">
      <div class="face front"><span class="lbl">${sideName(q.pSide)}</span>${spkBtn(q.p, langFor(set, q.pSide, q.p))}${faceHTML(c, q.pSide, q.p)}</div>
      <div class="face back"><span class="lbl">${sideName(q.aSide)}</span>${spkBtn(q.a, langFor(set, q.aSide, q.a))}${faceHTML(c, q.aSide, q.a)}</div>
    </div></div>`;
  };
  let keys = null;
  onKeys(e => { if (keys && !['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) keys(e); });

  function chooser() {
    keys = null;
    const nStar = set.cards.filter(c => c.starred).length;
    const opts = [
      ['browse', '👀 Duyệt tìm', 'Lật thẻ qua lại theo cách thông thường. Phù hợp để làm quen với thuật ngữ.'],
      ['basic', '🗂️ Phân loại cơ bản', 'Chia thẻ thành “đã biết” và “chưa biết”. Hiệu quả để học thuật ngữ mới nhanh.'],
      ['srs', '📅 Lặp lại ngắt quãng', 'Ôn mỗi thẻ đúng lúc bạn sắp quên. Tối ưu cho việc ghi nhớ lâu dài.']
    ];
    app.innerHTML = `${top()}
      <h1>Thẻ ghi nhớ</h1><p class="muted" style="margin-top:0">Chọn cách học thẻ</p>
      <div class="choice-list">${opts.map(([v, t, d]) => `<button type="button" class="choice ${mode === v ? 'on' : ''}" data-v="${v}"><b>${t}</b><span class="small muted">${d}</span></button>`).join('')}</div>
      <label class="chk"><input type="checkbox" id="star" ${onlyStar ? 'checked' : ''} ${nStar ? '' : 'disabled'}> Chỉ học thẻ gắn sao (${nStar})</label>
      <button class="btn btn-primary" id="go" style="width:100%;margin-top:8px">Bắt đầu</button>`;
    $$('.choice').forEach(b => b.onclick = () => { mode = b.dataset.v; $$('.choice').forEach(x => x.classList.toggle('on', x === b)); });
    $('#star').onchange = e => onlyStar = e.target.checked;
    $('#go').onclick = start;
    keys = e => { if (e.key === 'Enter') start(); };
  }
  function start() {
    setCfg('flashMode', mode);
    if (mode === 'srs') srsPlanView(); else if (mode === 'browse') browse(pool()); else basic(pool());
  }

  /* --- Duyệt tìm --- */
  function browse(deck0) {
    let deck = deck0.slice(), i = 0, flipped = false;
    const draw = () => {
      const c = deck[i];
      app.innerHTML = `${top(sideSeg())}
        <div class="small muted center" style="margin-top:10px">${i + 1} / ${deck.length}</div>
        <div class="bar primary"><i style="width:${(i + 1) / deck.length * 100}%"></i></div>
        ${cardHTML(c, flipped)}
        <p class="small muted center" style="margin:0 0 10px">Chạm để lật · Vuốt để chuyển thẻ</p>
        <div class="row" style="justify-content:center">
          <button class="btn btn-icon" id="prev" ${i ? '' : 'disabled'} aria-label="Thẻ trước">‹</button>
          <button class="btn btn-sm" id="shuf">🔀 Trộn</button>
          <button class="btn btn-sm" id="modes">Đổi cách học</button>
          <button class="btn btn-icon" id="next" ${i < deck.length - 1 ? '' : 'disabled'} aria-label="Thẻ sau">›</button>
        </div>`;
      bindSide(draw);
      const el = $('#fc');
      const go = d => { const j = i + d; if (j < 0 || j >= deck.length) return; i = j; flipped = false; draw(); };
      const flip = () => { flipped = !flipped; el.classList.toggle('flipped', flipped); SFX.play('flip'); };
      attachCard(el, { onTap: flip, onLeft: () => go(1), onRight: () => go(-1) });
      $('#prev').onclick = () => go(-1); $('#next').onclick = () => go(1);
      $('#shuf').onclick = () => { deck = shuffle(deck); i = 0; flipped = false; draw(); toast('Đã trộn thẻ'); };
      $('#modes').onclick = chooser;
      keys = e => { if (e.key === ' ') { e.preventDefault(); flip(); } else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); };
    };
    draw();
  }

  /* --- Phân loại cơ bản --- */
  function basic(cards) {
    let deck = cards.slice(), i = 0, known = [], unknown = [], flipped = false;
    const answer = ok => {
      const c = deck[i]; (ok ? known : unknown).push(c);
      record(set, c, ok); save(); SFX.play(ok ? 'correct' : 'soft'); i++; flipped = false; draw();
    };
    function draw() {
      if (i >= deck.length) return summary();
      const c = deck[i];
      app.innerHTML = `${top(sideSeg())}
        <div class="counts small" style="margin-top:10px"><span class="u">✕ ${unknown.length}</span><span class="muted">${i + 1} / ${deck.length}</span><span class="k">${known.length} ✓</span></div>
        <div class="bar primary"><i style="width:${i / deck.length * 100}%"></i></div>
        ${cardHTML(c, flipped)}
        <p class="small muted center" style="margin:0 0 10px">Chạm để lật · Vuốt trái: chưa biết · Vuốt phải: đã biết</p>
        <div class="row" style="justify-content:center">
          <button class="btn btn-bad" id="no" style="flex:1">✕ Chưa biết</button>
          <button class="btn btn-icon" id="prev" ${i ? '' : 'disabled'} aria-label="Hoàn tác">↶</button>
          <button class="btn btn-ok" id="yes" style="flex:1">Đã biết ✓</button>
        </div>
        <div class="row" style="justify-content:center;margin-top:12px">
          <button class="btn btn-sm" id="shuf">🔀 Trộn</button><button class="btn btn-sm" id="modes">Đổi cách học</button></div>`;
      bindSide(draw);
      const el = $('#fc');
      const flip = () => { flipped = !flipped; el.classList.toggle('flipped', flipped); SFX.play('flip'); };
      attachCard(el, { onTap: flip, onLeft: () => answer(false), onRight: () => answer(true) });
      $('#no').onclick = () => answer(false);
      $('#yes').onclick = () => answer(true);
      $('#prev').onclick = () => { i--; const c = deck[i]; known = known.filter(x => x !== c); unknown = unknown.filter(x => x !== c); flipped = false; draw(); };
      $('#shuf').onclick = () => { deck = shuffle(cards); i = 0; known = []; unknown = []; flipped = false; draw(); };
      $('#modes').onclick = chooser;
      keys = e => { if (e.key === ' ') { e.preventDefault(); flip(); } else if (e.key === 'ArrowRight') answer(true); else if (e.key === 'ArrowLeft') answer(false); };
    }
    function summary() {
      SFX.play(unknown.length ? 'round' : 'win');
      keys = null; set.studied = Date.now(); save(); markStudied();
      app.innerHTML = `${top()}
        <div class="card empty" style="margin-top:16px">
          <div class="big">🎉</div><h2>Bạn đã phân loại hết ${deck.length} thẻ!</h2>
          <p><span class="pill ok">Đã biết: ${known.length}</span> <span class="pill">Chưa biết: ${unknown.length}</span></p>
          <div class="row" style="justify-content:center">
            ${unknown.length ? `<button class="btn btn-primary" id="again">Ôn lại ${unknown.length} thẻ chưa biết</button>` : ''}
            <button class="btn" id="restart">Học lại từ đầu</button>
            <a class="btn" href="#/learn/${set.id}">Chuyển sang Học</a>
          </div>
        </div>`;
      if (unknown.length) $('#again').onclick = () => basic(shuffle(unknown));
      $('#restart').onclick = () => basic(cards);
    }
    draw();
  }

  /* --- Lặp lại ngắt quãng --- */
  function srsPlanView() {
    keys = null;
    const cards = pool(), p = srsPlan(set, cards), next = nextDue(set, cards), n = p.due.length + p.fresh.length;
    app.innerHTML = `${top()}
      <div class="card empty" style="margin-top:12px">
        <div class="big">📅</div><h2>Kế hoạch lặp lại ngắt quãng hôm nay</h2>
        <div class="plan"><div><b>${p.due.length}</b><span>Thẻ cần ôn</span></div><div><b>${p.fresh.length}</b><span>Thẻ mới</span></div></div>
        ${n ? `<button class="btn btn-primary" id="go" style="min-width:200px">Bắt đầu</button>`
        : `<p>Bạn đã hoàn thành kế hoạch hôm nay! 🎉${next ? `<br>Lần ôn tiếp theo: <b>sau ${fmtIvl(next - Date.now())}</b>.` : ''}</p>`}
        <p class="small muted" style="margin-top:16px">Tối đa
          <select id="npd" class="input sel inline">${[5, 10, 20, 30, 50, 100].map(x => `<option ${x === cfg('newPerDay') ? 'selected' : ''}>${x}</option>`).join('')}</select>
          thẻ mới mỗi ngày</p>
        <button class="btn btn-ghost btn-sm" id="modes">Đổi cách học</button>
      </div>`;
    $('#npd').onchange = e => { setCfg('newPerDay', +e.target.value); srsPlanView(); };
    $('#modes').onclick = chooser;
    if (n) { $('#go').onclick = () => srsSession([...p.due, ...p.fresh]); keys = e => { if (e.key === 'Enter') $('#go').click(); }; }
  }
  function srsSession(queue) {
    let flipped = false, reviewed = 0;
    const GR = [['Xem lại', 'bad'], ['Khó', 'hard'], ['Ổn', 'good'], ['Dễ', 'easy']];
    const STATE = { new: 'Thẻ mới', learning: 'Đang học', relearn: 'Học lại', review: 'Ôn tập' };
    function grade(g) {
      const c = queue.shift(), s = srsCard(set, c);
      if (s.state === 'new') srsDayState(set).newSeen++;
      const ns = srsNext(s, g); set.srs[c.id] = ns;
      record(set, c, g >= 2); reviewed++;
      SFX.play(g >= 3 ? 'correct' : g === 2 ? 'tap' : 'soft');
      if (ns.due - Date.now() < 20 * MIN) queue.splice(Math.min(queue.length, [0, 3, 5, 8, 8][g]), 0, c);
      save(); flipped = false; draw();
    }
    function draw() {
      if (!queue.length) return done();
      const c = queue[0], s = srsCard(set, c);
      const labels = [1, 2, 3, 4].map(g => { const ms = srsNext(s, g).due - Date.now(); return (ms < 60 * MIN ? 'Tối đa ' : '') + fmtIvl(ms); });
      app.innerHTML = `${top(sideSeg())}
        <div class="row small" style="margin-top:10px"><span class="pill ${s.state === 'new' ? 'p' : s.state === 'review' ? 'ok' : ''}">${STATE[s.state]}</span><span class="spacer"></span><span class="muted">Còn ${queue.length} thẻ</span></div>
        ${cardHTML(c, flipped)}
        ${flipped
          ? `<div class="grades">${GR.map(([t, k], i) => `<button class="btn grade g-${k}" data-g="${i + 1}"><b>${t}</b><span>${labels[i]}</span></button>`).join('')}</div>
             <p class="small muted center">Vuốt phải: Ổn · Vuốt trái: Xem lại · Phím 1–4</p>`
          : `<button class="btn btn-primary" id="show" style="width:100%">Hiện đáp án</button>
             <p class="small muted center">Hãy tự nhớ lại đáp án trước khi lật thẻ</p>`}`;
      bindSide(draw);
      const el = $('#fc');
      const flip = () => { flipped = !flipped; SFX.play('flip'); draw(); };
      attachCard(el, { onTap: flip, onLeft: () => grade(1), onRight: () => grade(3) });
      if (flipped) $$('.grade').forEach(b => b.onclick = () => grade(+b.dataset.g));
      else $('#show').onclick = flip;
      keys = e => {
        if (e.key === ' ' || (e.key === 'Enter' && !flipped)) { e.preventDefault(); flip(); }
        else if (flipped && /^[1-4]$/.test(e.key)) grade(+e.key);
      };
    }
    function done() {
      keys = null; set.studied = Date.now(); save(); markStudied();
      SFX.play('win');
      const next = nextDue(set, pool());
      app.innerHTML = `${top()}
        <div class="card empty" style="margin-top:16px">
          <div class="big">✅</div><h2>Xong kế hoạch hôm nay!</h2>
          <p>Bạn đã ôn ${reviewed} lượt thẻ.${next ? `<br>Lần ôn tiếp theo: <b>sau ${fmtIvl(next - Date.now())}</b>.` : ''}</p>
          <div class="row" style="justify-content:center"><a class="btn btn-primary" href="#/set/${set.id}">Về học phần</a><button class="btn" id="plan">Xem kế hoạch</button></div>
        </div>`;
      $('#plan').onclick = srsPlanView;
    }
    draw();
  }

  if (extra === 'srs') { mode = 'srs'; srsPlanView(); }
  else if (extra === 'browse') browse(set.cards);
  else chooser();
}

/* ============ Chế độ Học (thích ứng) ============ */
function viewLearn(set, extra) {
  const L = () => cfg('learn');
  const bucketF = /^b[012]$/.test(extra || '') ? +extra[1] : null;
  const stagesN = () => L().goal === 'cram' ? 1 : 2;
  let sess = null, round = [], qi = 0, rs = { ok: 0, bad: 0 };
  const cardsOf = () => sess.ids.map(id => set.cards.find(c => c.id === id)).filter(Boolean);
  const progOf = c => Math.min(stagesN(), sess.prog[c.id] || 0);
  const top = () => `<div class="row">${backLink(`#/set/${set.id}`, set.title)}<span class="spacer"></span>
    <button type="button" class="btn btn-ghost btn-icon" id="cfgBtn" aria-label="Tùy chọn">⚙️</button></div>`;
  const progHTML = () => {
    const n = cardsOf().length * stagesN(), d = cardsOf().reduce((a, c) => a + progOf(c), 0);
    return `<div class="row small muted" style="margin-top:8px"><b class="k">${d}</b><span class="spacer"></span><span>${n}</span></div>
      <div class="bar"><i style="width:${n ? d / n * 100 : 0}%"></i></div>`;
  };
  const bindTop = () => $('#cfgBtn').onclick = openSettings;

  onKeys(e => {
    const tag = document.activeElement?.tagName;
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(tag) || $('.sheet-bg')) return;
    if (e.key === 'Enter') {
      if (tag === 'BUTTON' || tag === 'A') return;
      const n = $('#next'); if (n && !n.hidden) { e.preventDefault(); n.click(); return; }
      const g = $('#go') || $('#cont'); if (g) { e.preventDefault(); g.click(); }
    }
    const k = +e.key; if (k >= 1 && k <= 4) { const o = $$('.opt')[k - 1]; o && o.click(); }
  });

  function intro() {
    sess = null;
    const pool = bucketF == null ? set.cards : set.cards.filter(c => bucket(set, c) === bucketF);
    const saved = set.learnSess;
    const resumable = saved && saved.bucket === bucketF && saved.ids.some(id => set.cards.find(c => c.id === id) && (saved.prog[id] || 0) < stagesN());
    app.innerHTML = `${top()}
      <h1>Chế độ Học</h1>
      ${bucketF != null ? `<p><span class="pill p">Nhóm “${BUCKETS[bucketF]}”: ${pool.length} thẻ</span></p>` : ''}
      <p class="muted" style="margin-top:0">Chọn mục tiêu cho phiên học này</p>
      <div class="choice-list">
        <button type="button" class="choice ${L().goal === 'cram' ? 'on' : ''}" data-v="cram"><b>⚡ Học nhồi nhét cho bài thi</b><span class="small muted">Mỗi thuật ngữ cần trả lời đúng 1 lần. Nhanh, hợp để ôn cấp tốc.</span></button>
        <button type="button" class="choice ${L().goal === 'all' ? 'on' : ''}" data-v="all"><b>🧠 Ghi nhớ tất cả</b><span class="small muted">Mỗi thuật ngữ cần đúng 2 lần: nhận biết (trắc nghiệm), rồi nhớ lại (tự luận).</span></button>
      </div>
      ${resumable ? `<button class="btn" id="resume" style="width:100%;margin-bottom:8px">↻ Tiếp tục phiên trước</button>` : ''}
      ${pool.length ? `<button class="btn btn-primary" id="go" style="width:100%">Bắt đầu chế độ Học</button>` : `<p class="muted">Nhóm này chưa có thẻ nào.</p>`}`;
    bindTop();
    $$('.choice').forEach(b => b.onclick = () => { setCfg('learn', { ...L(), goal: b.dataset.v }); intro(); });
    if (resumable) $('#resume').onclick = () => { sess = saved; newRound(); };
    if (pool.length) $('#go').onclick = () => {
      sess = set.learnSess = { bucket: bucketF, ids: pool.map(c => c.id), prog: {} };
      save(); newRound();
    };
  }
  function newRound() {
    const rem = cardsOf().filter(c => progOf(c) < stagesN());
    if (!rem.length) return done();
    const order = (L().shuffle ? shuffle(rem) : rem.slice()).sort((a, b) => progOf(b) - progOf(a));
    round = order.slice(0, 7); qi = 0; rs = { ok: 0, bad: 0 };
    ask();
  }
  function qType(c) {
    const l = L();
    const avail = ['mc', 'wr', 'flash'].filter(t => l[t] && (t !== 'mc' || set.cards.length >= 2));
    if (!avail.length) return 'flash';
    if (stagesN() === 1) return avail[Math.random() * avail.length | 0];
    const pref = progOf(c) === 0 ? ['mc', 'flash', 'wr'] : ['wr', 'mc', 'flash'];
    return pref.find(t => avail.includes(t));
  }
  function ask() {
    if (qi >= round.length) return roundEnd();
    const c = round[qi], type = qType(c), dirn = pickDir(cfg('answerWith')), q = qa(c, dirn);
    const label = { mc: 'Trắc nghiệm', wr: 'Tự luận', flash: 'Thẻ ghi nhớ' }[type];
    app.innerHTML = `${top()}${progHTML()}
      <div class="card q-card" style="margin-top:14px">
        <div class="row small muted"><span>${sideName(q.pSide)}</span><span class="spacer"></span><span class="pill p">${label}</span>${spkBtn(q.p, langFor(set, q.pSide, q.p))}</div>
        ${q.pSide === 'def' ? `<div class="q-media">${defExtras(set, c)}</div>` : ''}
        <div class="q-prompt">${esc(q.p)}</div>
        <div id="qbody"></div><div id="fb"></div>
      </div>`;
    bindTop();
    if (L().tts) speak(q.p, langFor(set, q.pSide, q.p));
    ({ mc: askMC, wr: askWR, flash: askFlash })[type](c, q, dirn);
  }
  function askMC(c, q, dirn) {
    const opts = mcOptions(set, c, dirn);
    $('#qbody').innerHTML = `<div class="small muted" style="margin-bottom:8px">Chọn đáp án đúng</div>
      <div class="opts">${opts.map((o, k) => `<button class="btn opt" data-id="${o.id}"><span class="key">${k + 1}</span>${esc(qa(o, dirn).a)}</button>`).join('')}</div>
      <button class="btn btn-ghost btn-sm" id="idk" style="margin-top:8px">Bạn không biết?</button>`;
    let answered = false;
    const choose = btn => {
      if (answered) return; answered = true; $('#idk').remove();
      const ok = !!btn && btn.dataset.id === c.id;
      $$('.opt').forEach(b => { if (b.dataset.id === c.id) b.classList.add('correct'); });
      if (btn && !ok) btn.classList.add('wrong');
      grade(c, q, ok, { picked: !!btn });
    };
    $$('.opt').forEach(b => b.onclick = () => choose(b));
    $('#idk').onclick = () => choose(null);
  }
  function askWR(c, q) {
    $('#qbody').innerHTML = `<form id="wf" class="row" autocomplete="off">
        <input class="input" id="ans" placeholder="Nhập ${sideName(q.aSide).toLowerCase()}…" style="flex:1" autocapitalize="off" autocorrect="off" spellcheck="false">
        <button class="btn btn-primary">Trả lời</button></form>
      <button class="btn btn-ghost btn-sm" id="idk" style="margin-top:6px">Bạn không biết?</button>`;
    const inp = $('#ans'); setTimeout(() => inp.focus(), 50);
    let answered = false;
    const submit = v => {
      if (answered) return; answered = true; inp.disabled = true; $('#idk').remove(); $('#wf button').remove();
      const r = checkAnswer(v, q.a, cfg('grading'));
      grade(c, q, r !== 'wrong', { close: r === 'close', typed: v.trim(), written: true });
    };
    $('#wf').onsubmit = e => { e.preventDefault(); submit(inp.value); };
    $('#idk').onclick = () => submit('');
  }
  function askFlash(c, q) {
    $('#qbody').innerHTML = `<button class="btn" id="reveal" style="width:100%">Hiện đáp án</button>`;
    $('#reveal').onclick = () => {
      let done = false;
      $('#qbody').innerHTML = `<div class="reveal-ans">${q.aSide === 'def' ? defExtras(set, c) : ''}<span>${esc(q.a)}</span>${spkBtn(q.a, langFor(set, q.aSide, q.a))}</div>
        <div class="small muted" style="margin:10px 0 6px">Bạn đã nhớ đúng chưa?</div>
        <div class="tf"><button class="btn btn-bad" id="no">Chưa nhớ</button><button class="btn btn-ok" id="yes">Đã nhớ</button></div>`;
      const pickF = ok => { if (done) return; done = true; $('#qbody .tf').remove(); grade(c, q, ok, { self: true }); };
      $('#no').onclick = () => pickF(false); $('#yes').onclick = () => pickF(true);
      $('#yes').focus();
    };
    $('#reveal').focus();
  }
  function grade(c, q, ok, o = {}) {
    const before = sess.prog[c.id] || 0;
    sess.prog[c.id] = ok ? before + 1 : Math.max(0, before - 1);
    record(set, c, ok); ok ? rs.ok++ : rs.bad++;
    if (ok) SFX.play('correct'); else { SFX.play(o.self ? 'soft' : 'wrong'); SFX.buzz(); }
    if (!ok) round.push(c); // hỏi lại cuối vòng
    save();
    const myQi = qi;
    const needRetype = !ok && o.written && L().retype;
    let html;
    if (ok) html = `<div class="feedback ok">${o.close ? 'Gần đúng — được chấp nhận!' : pick(['Chính xác! 🎯', 'Tuyệt vời!', 'Giỏi lắm!', 'Đúng rồi!'], 1)[0]}
      ${o.close ? `<span class="ans">Đáp án chuẩn: <b>${esc(q.a)}</b></span>` : ''}</div>`;
    else html = `<div class="feedback bad">${o.typed || o.picked ? 'Chưa đúng, cố lên nhé!' : 'Không sao, hãy ghi nhớ đáp án này:'}
      ${o.self ? '' : `<span class="ans">Đáp án: <b>${esc(q.a)}</b></span>`}
      ${o.typed ? `<span class="ans small">Bạn trả lời: ${esc(o.typed)}</span>` : ''}</div>`;
    if (needRetype) html += `<form id="rt" class="row" style="margin-top:10px" autocomplete="off">
      <input class="input" id="rti" placeholder="Nhập lại đáp án đúng để tiếp tục" style="flex:1" autocapitalize="off" autocorrect="off" spellcheck="false">
      <button class="btn btn-primary">Kiểm tra</button></form>`;
    html += `<div class="row" style="margin-top:10px">${!ok && o.typed ? '<button class="btn btn-sm" id="ovr">Tôi đã trả lời đúng</button>' : ''}
      <span class="spacer"></span><button class="btn btn-primary" id="next" ${needRetype ? 'hidden' : ''}>Tiếp tục ›</button></div>`;
    $('#fb').innerHTML = html;
    $('#next').onclick = next;
    if (needRetype) {
      const ri = $('#rti'); setTimeout(() => ri.focus(), 50);
      $('#rt').onsubmit = e => {
        e.preventDefault();
        if (checkAnswer(ri.value, q.a, 'moderate') !== 'wrong') {
          SFX.play('tap'); ri.disabled = true; $('#rt button').remove(); $('#next').hidden = false; $('#next').focus();
        } else { ri.classList.remove('shake'); void ri.offsetWidth; ri.classList.add('shake'); }
      };
    } else $('#next').focus();
    if (!ok && o.typed) $('#ovr').onclick = () => {
      round.pop(); rs.bad--; rs.ok++; sess.prog[c.id] = before + 1;
      set.hist[c.id].pop(); record(set, c, true); save(); next();
    };
    if (ok && !o.close) setTimeout(() => { if (qi === myQi && $('#next') && !$('.sheet-bg')) next(); }, 900);
  }
  function next() { qi++; ask(); }
  function roundEnd() {
    set.studied = Date.now(); save(); markStudied();
    const rem = cardsOf().filter(c => progOf(c) < stagesN()).length;
    SFX.play('round');
    app.innerHTML = `${top()}${progHTML()}
      <div class="card empty" style="margin-top:16px">
        <div class="big">💪</div><h2>Hoàn thành một vòng!</h2>
        <p><span class="pill ok">Đúng: ${rs.ok}</span> <span class="pill">Sai: ${rs.bad}</span></p>
        <p class="muted">${rem ? `Còn ${rem} thuật ngữ cần học.` : 'Bạn đã học xong tất cả!'}</p>
        <button class="btn btn-primary" id="cont">${rem ? 'Tiếp tục vòng sau' : 'Xem kết quả'}</button>
      </div>`;
    bindTop();
    $('#cont').onclick = newRound;
  }
  function done() {
    set.learnSess = null; save(); SFX.play('win');
    app.innerHTML = `${top()}
      <div class="card empty" style="margin-top:16px">
        <div class="big">🏆</div><h2>Bạn đã học xong ${cardsOf().length} thuật ngữ!</h2>
        <div class="row" style="justify-content:center">
          <a class="btn btn-primary" href="#/test/${set.id}">Làm bài kiểm tra</a>
          <a class="btn" href="#/flash/${set.id}/srs">Ôn bằng lặp lại ngắt quãng</a>
          <button class="btn" id="again">Học lại</button>
        </div>
      </div>`;
    bindTop();
    $('#again').onclick = intro;
  }
  function openSettings() {
    const l = L();
    const chk = (k, t) => `<label class="chk"><input type="checkbox" data-k="${k}" ${l[k] ? 'checked' : ''}> ${t}</label>`;
    sheet('Tùy chọn chế độ Học', `
      <h3>Mục tiêu</h3>${segHTML('goal', [['cram', 'Nhồi nhét'], ['all', 'Ghi nhớ tất cả']], l.goal)}
      <h3>Chung</h3>${chk('shuffle', 'Trộn thuật ngữ')}${chk('tts', 'Tự động đọc câu hỏi')}
      <h3>Trả lời bằng</h3>${segHTML('aw', AW_OPTS, cfg('answerWith'))}
      <h3>Loại câu hỏi</h3>${chk('flash', 'Thẻ ghi nhớ (tự đánh giá)')}${chk('mc', 'Trắc nghiệm')}${chk('wr', 'Tự luận')}
      <h3>Chấm điểm câu tự luận</h3>${gradingHTML()}
      ${chk('retype', 'Nhập lại câu trả lời đúng khi trả lời sai câu tự luận')}
      <button class="btn" id="restart" style="width:100%;margin-top:14px">↺ Bắt đầu lại chế độ Học</button>`,
      (el, close) => {
        el.addEventListener('change', e => {
          const k = e.target.dataset.k; if (!k) return;
          const nl = L(); nl[k] = e.target.checked;
          if (!nl.flash && !nl.mc && !nl.wr) { e.target.checked = true; nl[k] = true; toast('Cần bật ít nhất một loại câu hỏi'); }
          setCfg('learn', nl);
        });
        bindSeg(el, 'goal', v => setCfg('learn', { ...L(), goal: v }));
        bindSeg(el, 'aw', v => setCfg('answerWith', v));
        bindGrading(el);
        $('#restart', el).onclick = () => { set.learnSess = null; save(); sess = null; close(); };
      },
      () => {
        if (!sess) return intro();
        const fb = $('#fb');
        if (fb && !fb.innerHTML) ask(); // câu chưa trả lời: hỏi lại với cài đặt mới
      });
  }
  intro();
}

/* ============ Kiểm tra ============ */
function viewTest(set) {
  function setup() {
    const t = cfg('test');
    const chk = (k, txt) => `<label class="chk"><input type="checkbox" id="${k}" ${t[k] ? 'checked' : ''}> ${txt}</label>`;
    app.innerHTML = `${backLink(`#/set/${set.id}`, set.title)}
      <h1>Thiết lập bài kiểm tra</h1>
      <div class="card">
        <label class="chk">Số câu hỏi <span class="small muted">(tối đa ${set.cards.length})</span>
          <input class="input" type="number" id="n" min="1" max="${set.cards.length}" value="${Math.min(t.n, set.cards.length)}" style="width:90px;margin-left:auto"></label>
        ${chk('instant', 'Hiển thị đáp án ngay sau mỗi câu')}
        <div class="row" style="padding:6px 0">Trả lời bằng<span class="spacer"></span>${segHTML('aw', AW_OPTS, cfg('answerWith'))}</div>
        <h3>Loại câu hỏi</h3>
        ${chk('tf', 'Đúng / Sai')}${chk('mc', 'Trắc nghiệm')}${chk('wr', 'Tự luận')}
        <h3>Chấm điểm câu tự luận</h3>${gradingHTML()}
        <button class="btn btn-primary" id="go" style="width:100%;margin-top:14px">Bắt đầu kiểm tra</button>
      </div>`;
    bindSeg(app, 'aw', v => setCfg('answerWith', v));
    bindGrading(app);
    $('#go').onclick = () => {
      const nt = {
        n: Math.max(1, Math.min(set.cards.length, +$('#n').value || 1)),
        instant: $('#instant').checked, tf: $('#tf').checked, mc: $('#mc').checked, wr: $('#wr').checked
      };
      if (!nt.tf && !nt.mc && !nt.wr) return toast('Chọn ít nhất một dạng câu hỏi');
      setCfg('test', nt); run(nt);
    };
  }
  function run(t) {
    const types = [t.tf && 'tf', t.mc && 'mc', t.wr && 'wr'].filter(Boolean);
    const label = { tf: 'Đúng / Sai', mc: 'Trắc nghiệm', wr: 'Tự luận' };
    const qs = pick(set.cards, t.n).map((c, k) => {
      const type = types[k % types.length], dirn = pickDir(cfg('answerWith'));
      const q = { c, type, dirn, qa: qa(c, dirn), done: false };
      if (type === 'tf') {
        const truth = Math.random() < .5 || set.cards.length < 2;
        const shown = truth ? c : pick(set.cards.filter(x => x.id !== c.id), 1)[0];
        q.shownA = qa(shown, dirn).a; q.truth = q.shownA === q.qa.a;
      }
      if (type === 'mc') q.opts = mcOptions(set, c, dirn);
      return q;
    }).sort((a, b) => types.indexOf(a.type) - types.indexOf(b.type));
    const ans = {};
    app.innerHTML = `${backLink(`#/set/${set.id}`, set.title)}
      <h1>Bài kiểm tra · ${qs.length} câu</h1>
      <form id="tform" autocomplete="off" novalidate>
      ${qs.map((q, k) => `
        <div class="card test-q" data-k="${k}">
          <div class="row small muted"><span>Câu ${k + 1}/${qs.length} · ${sideName(q.qa.pSide)}</span><span class="spacer"></span><span class="pill p">${label[q.type]}</span></div>
          ${q.qa.pSide === 'def' ? `<div class="q-media">${defExtras(set, q.c)}</div>` : ''}
          <div class="q-prompt" style="font-size:19px">${esc(q.qa.p)}</div>
          ${q.type === 'tf' ? `
            <div class="small muted">${sideName(q.qa.aSide)}: <b>${esc(q.shownA)}</b></div>
            <div class="tf" style="margin-top:10px"><button type="button" class="btn opt" data-v="1">Đúng</button><button type="button" class="btn opt" data-v="0">Sai</button></div>` : ''}
          ${q.type === 'mc' ? `<div class="opts">${q.opts.map(o => `<button type="button" class="btn opt" data-v="${o.id}">${esc(qa(o, q.dirn).a)}</button>`).join('')}</div>` : ''}
          ${q.type === 'wr' ? `<div class="row"><input class="input wr" placeholder="Nhập ${sideName(q.qa.aSide).toLowerCase()}" style="flex:1" autocapitalize="off" autocorrect="off" spellcheck="false">
            ${t.instant ? '<button type="button" class="btn btn-sm chk-btn">Kiểm tra</button>' : ''}</div>` : ''}
          <div class="res"></div>
        </div>`).join('')}
        <button class="btn btn-primary" id="submitBtn" style="width:100%">Nộp bài</button>
      </form>`;
    function evaluate(k) {
      const q = qs[k]; if (q.done) return q.ok;
      q.done = true;
      const el = $(`.test-q[data-k="${k}"]`); let ok = false, close = false;
      if (q.type === 'tf') {
        ok = ans[k] != null && (ans[k] === '1') === q.truth;
        $$('.opt', el).forEach(b => { if ((b.dataset.v === '1') === q.truth) b.classList.add('correct'); else if (b.classList.contains('sel')) b.classList.add('wrong'); });
      }
      if (q.type === 'mc') {
        ok = ans[k] === q.c.id;
        $$('.opt', el).forEach(b => { if (b.dataset.v === q.c.id) b.classList.add('correct'); else if (b.classList.contains('sel')) b.classList.add('wrong'); });
      }
      if (q.type === 'wr') {
        const inp = $('.wr', el), r = checkAnswer(inp.value, q.qa.a, cfg('grading'));
        ok = r !== 'wrong'; close = r === 'close'; inp.disabled = true;
        const cb = $('.chk-btn', el); cb && cb.remove();
      }
      q.ok = ok; record(set, q.c, ok); save();
      if (t.instant && !form.dataset.done) { SFX.play(ok ? 'correct' : 'wrong'); if (!ok) SFX.buzz(); }
      el.classList.add(ok ? 'ok' : 'bad');
      $('.res', el).innerHTML = `<div class="feedback ${ok ? 'ok' : 'bad'}">${ok ? (close ? 'Gần đúng — được chấp nhận' : 'Đúng') : 'Sai'}<span class="ans">Đáp án: <b>${esc(q.qa.a)}</b></span></div>`;
      return ok;
    }
    const form = $('#tform');
    form.addEventListener('click', e => {
      const chkBtn = e.target.closest('.chk-btn');
      if (chkBtn) { evaluate(+chkBtn.closest('.test-q').dataset.k); return; }
      const b = e.target.closest('.test-q .opt'); if (!b || form.dataset.done) return;
      const qEl = b.closest('.test-q'), k = +qEl.dataset.k;
      if (qs[k].done) return;
      $$('.opt', qEl).forEach(x => x.classList.remove('sel')); b.classList.add('sel');
      ans[k] = b.dataset.v;
      if (t.instant) evaluate(k);
    });
    form.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || !e.target.classList.contains('wr')) return;
      e.preventDefault();
      const k = +e.target.closest('.test-q').dataset.k;
      if (t.instant && e.target.value.trim()) evaluate(k);
      const nextInp = $$('.wr', form).find(x => !x.disabled && x !== e.target && !x.value);
      nextInp ? nextInp.focus() : e.target.blur();
    });
    form.onsubmit = e => {
      e.preventDefault();
      if (form.dataset.done) return;
      const unanswered = qs.filter((q, k) => !q.done && (q.type === 'wr' ? !$(`.test-q[data-k="${k}"] .wr`).value.trim() : ans[k] == null)).length;
      if (unanswered && !confirm(`Còn ${unanswered} câu chưa trả lời. Vẫn nộp bài?`)) return;
      form.dataset.done = 1;
      const score = qs.map((q, k) => evaluate(k)).filter(Boolean).length;
      set.studied = Date.now(); save(); markStudied();
      const pct = Math.round(score / qs.length * 100);
      SFX.play(pct >= 70 ? 'win' : 'round');
      form.insertAdjacentHTML('afterbegin', `
        <div class="card empty" style="margin-bottom:14px">
          <div class="score">${pct}%</div>
          <p>Đúng ${score}/${qs.length} câu. ${pct >= 90 ? 'Xuất sắc! 🌟' : pct >= 70 ? 'Làm tốt lắm! 👍' : 'Hãy ôn thêm ở chế độ Học nhé.'}</p>
          <div class="row" style="justify-content:center">
            <button type="button" class="btn btn-primary" id="retest">Làm bài mới</button>
            <a class="btn" href="#/learn/${set.id}">Ôn ở chế độ Học</a>
          </div>
        </div>`);
      $('#submitBtn').remove();
      $('#retest').onclick = setup;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
  }
  setup();
}

/* ============ Ghép thẻ (trò chơi, không tính vào tiến độ) ============ */
function viewMatch(set) {
  let timer = null;
  function intro() {
    clearInterval(timer);
    app.innerHTML = `${backLink(`#/set/${set.id}`, set.title)}
      <div class="card empty" style="margin-top:12px">
        <div class="big">⚡</div><h2>Ghép thẻ</h2>
        <p class="muted">Ghép mỗi thuật ngữ với định nghĩa của nó nhanh nhất có thể. Chọn sai bị cộng 1 giây.</p>
        ${set.bestMatch ? `<p>Kỷ lục: <b>${(set.bestMatch / 10).toFixed(1)} giây</b></p>` : ''}
        <button class="btn btn-primary" id="go">Bắt đầu</button>
      </div>`;
    $('#go').onclick = play;
  }
  function play() {
    const cards = pick(set.cards, 6);
    const tiles = shuffle(cards.flatMap(c => [{ id: c.id, text: c.term }, { id: c.id, text: c.def, img: c.img }]));
    let t = 0, sel = null, left = cards.length, lock = false;
    app.innerHTML = `<div class="row">${backLink(`#/set/${set.id}`, set.title)}<span class="spacer"></span><span class="timer" id="tm">0.0</span></div>
      <div class="match-grid">${tiles.map((x, k) => `<div class="tile" data-k="${k}">${x.img ? imgTag(x.img, 'tile-img') : ''}<span>${esc(x.text)}</span></div>`).join('')}</div>`;
    timer = setInterval(() => { t++; const el = $('#tm'); if (el) el.textContent = (t / 10).toFixed(1); }, 100);
    $$('.tile').forEach(el => el.onclick = () => {
      if (lock || el.classList.contains('gone')) return;
      const x = tiles[+el.dataset.k];
      if (!sel) { sel = el; el.classList.add('sel'); SFX.play('tap'); return; }
      if (sel === el) { el.classList.remove('sel'); sel = null; return; }
      const y = tiles[+sel.dataset.k];
      if (x.id === y.id) {
        el.classList.add('gone'); sel.classList.add('gone'); sel = null;
        if (--left === 0) finish(t); else SFX.play('match');
      } else {
        t += 10; lock = true; SFX.play('wrong'); SFX.buzz();
        const a = sel; a.classList.remove('sel'); a.classList.add('bad'); el.classList.add('bad'); sel = null;
        setTimeout(() => { a.classList.remove('bad'); el.classList.remove('bad'); lock = false; }, 450);
      }
    });
  }
  function finish(t) {
    clearInterval(timer);
    const isRecord = !set.bestMatch || t < set.bestMatch;
    SFX.play('win');
    if (isRecord) set.bestMatch = t;
    set.studied = Date.now(); save(); markStudied();
    app.innerHTML = `${backLink(`#/set/${set.id}`, set.title)}
      <div class="card empty" style="margin-top:12px">
        <div class="big">${isRecord ? '🏆' : '⏱️'}</div>
        <h2>${(t / 10).toFixed(1)} giây</h2>
        <p>${isRecord ? 'Kỷ lục mới!' : `Kỷ lục của bạn: ${(set.bestMatch / 10).toFixed(1)} giây`}</p>
        <button class="btn btn-primary" id="again">Chơi lại</button>
      </div>`;
    $('#again').onclick = play;
  }
  cleanup = () => clearInterval(timer);
  intro();
}

/* ============ Trò chơi: Lật cặp (trí nhớ) ============ */
function viewMemory(set) {
  let timer = null;
  const back = backLink(`#/set/${set.id}`, set.title);
  function intro() {
    clearInterval(timer);
    const b = set.bestMemory;
    app.innerHTML = `${back}
      <div class="card empty" style="margin-top:12px">
        <div class="big">🃏</div><h2>Lật cặp</h2>
        <p class="muted">Các thẻ đều úp xuống. Mỗi lượt lật 2 thẻ để tìm cặp thuật ngữ – định nghĩa. Nhớ vị trí các thẻ đã thấy để thắng với ít lượt nhất!</p>
        ${b ? `<p>Kỷ lục: <b>${b.moves} lượt · ${(b.t / 10).toFixed(1)} giây</b></p>` : ''}
        <button class="btn btn-primary" id="go">Bắt đầu</button>
      </div>`;
    $('#go').onclick = play;
  }
  function play() {
    clearInterval(timer);
    const n = Math.min(6, set.cards.length), cards = pick(set.cards, n);
    const tiles = shuffle(cards.flatMap(c => [{ id: c.id, text: c.term, side: 'term' }, { id: c.id, text: c.def, img: c.img, side: 'def' }]));
    let open = [], moves = 0, found = 0, t = 0, lock = false;
    app.innerHTML = `<div class="row">${back}<span class="spacer"></span><span class="small muted" id="mv">0 lượt</span>&nbsp;<span class="timer" id="tm">0.0</span></div>
      <div class="mem-grid">${tiles.map((x, k) => `
        <button type="button" class="mem" data-k="${k}" aria-label="Thẻ úp số ${k + 1}"><span class="mem-inner">
          <span class="mem-face mem-back">?</span>
          <span class="mem-face mem-front ${x.side}">${x.img ? imgTag(x.img, 'tile-img') : ''}<span>${esc(x.text)}</span></span>
        </span></button>`).join('')}</div>`;
    timer = setInterval(() => { t++; const el = $('#tm'); if (el) el.textContent = (t / 10).toFixed(1); }, 100);
    $$('.mem').forEach(el => el.onclick = () => {
      if (lock || el.classList.contains('up')) return;
      el.classList.add('up'); open.push(el); SFX.play('flip');
      if (open.length < 2) return;
      moves++; $('#mv').textContent = `${moves} lượt`;
      const [a, b] = open; open = [];
      if (tiles[+a.dataset.k].id === tiles[+b.dataset.k].id) {
        a.classList.add('done'); b.classList.add('done');
        setTimeout(() => SFX.play('match'), 200);
        if (++found === n) { clearInterval(timer); setTimeout(() => finish(moves, t, n), 600); }
      } else {
        lock = true;
        setTimeout(() => { a.classList.add('miss'); b.classList.add('miss'); SFX.play('soft'); }, 350);
        setTimeout(() => { a.classList.remove('up', 'miss'); b.classList.remove('up', 'miss'); lock = false; }, 1000);
      }
    });
  }
  function finish(moves, t, n) {
    const b = set.bestMemory;
    const isRecord = !b || moves < b.moves || (moves === b.moves && t < b.t);
    if (isRecord) set.bestMemory = { moves, t };
    set.studied = Date.now(); save(); markStudied();
    const stars = moves <= n + 1 ? 3 : moves <= n * 1.6 ? 2 : 1;
    SFX.play('win');
    app.innerHTML = `${back}
      <div class="card empty" style="margin-top:12px">
        <div class="big">${'⭐'.repeat(stars)}</div>
        <h2>${moves} lượt · ${(t / 10).toFixed(1)} giây</h2>
        <p>${isRecord ? '🏆 Kỷ lục mới!' : `Kỷ lục của bạn: ${set.bestMemory.moves} lượt · ${(set.bestMemory.t / 10).toFixed(1)} giây`}</p>
        <p class="small muted">Tối thiểu cần ${n} lượt nếu nhớ hoàn hảo.</p>
        <button class="btn btn-primary" id="again">Chơi lại</button>
      </div>`;
    $('#again').onclick = play;
  }
  cleanup = () => clearInterval(timer);
  intro();
}

/* ============ Trò chơi: Leo tháp (trả lời nhanh, 3 mạng) ============ */
function viewTower(set) {
  let timer = null;
  const back = backLink(`#/set/${set.id}`, set.title);
  const stop = () => clearInterval(timer);
  onKeys(e => { const k = +e.key; if (k >= 1 && k <= 4) { const o = $$('.tower-q .opt')[k - 1]; o && o.click(); } });
  const prevCleanup = cleanup; cleanup = () => { stop(); prevCleanup && prevCleanup(); };
  function intro() {
    stop();
    app.innerHTML = `${back}
      <div class="card empty" style="margin-top:12px">
        <div class="big">🧗</div><h2>Leo tháp</h2>
        <p class="muted">Trả lời đúng để xây thêm một tầng. Mỗi câu có giới hạn thời gian, càng lên cao càng nhanh.
          Bạn có 3 mạng ❤️; đúng liền 5 câu được thưởng thêm 1 mạng.</p>
        ${set.bestTower ? `<p>Kỷ lục: <b>tầng ${set.bestTower}</b></p>` : ''}
        <button class="btn btn-primary" id="go">Bắt đầu leo</button>
      </div>`;
    $('#go').onclick = play;
  }
  function play() {
    stop();
    let lives = 3, floor = 0, combo = 0, deck = [], q = null, tLimit = 0, tStart = 0, locked = true, lastTick = 0;
    const livesHTML = () => '❤️'.repeat(lives) + '🤍'.repeat(Math.max(0, 3 - lives));
    function nextQ() {
      if (!deck.length) deck = shuffle(set.cards);
      const c = deck.pop(), dirn = pickDir(cfg('answerWith'));
      q = { c, dirn, qa: qa(c, dirn), opts: mcOptions(set, c, dirn) };
      tLimit = Math.max(4000, 10000 - floor * 300);
      draw(); tStart = performance.now(); locked = false;
    }
    function draw() {
      const shown = Math.min(floor, 12);
      app.innerHTML = `<div class="row">${back}<span class="spacer"></span><span class="lives" id="lives">${livesHTML()}</span></div>
        <div class="tower-wrap">
          <div class="tower" aria-label="Đã xây ${floor} tầng">
            <span class="climber">🧗</span>
            ${Array.from({ length: shown }, (_, i) => `<i style="--h:${((floor - i) * 47) % 360}"></i>`).join('')}
            <span class="ground"></span>
          </div>
          <div class="tower-q">
            <div class="row"><b class="floor">Tầng ${floor}</b><span class="spacer"></span>${combo >= 2 ? `<span class="pill p">🔥 ${combo} liên tiếp</span>` : ''}</div>
            <div class="tbar"><i id="tb"></i></div>
            ${q.qa.pSide === 'def' ? `<div class="q-media">${defExtras(set, q.c)}</div>` : ''}
            <div class="q-prompt">${esc(q.qa.p)}</div>
            <div class="opts">${q.opts.map((o, k) => `<button class="btn opt" data-id="${o.id}"><span class="key">${k + 1}</span>${esc(qa(o, q.dirn).a)}</button>`).join('')}</div>
          </div>
        </div>`;
      $$('.tower-q .opt').forEach(b => b.onclick = () => answer(b));
    }
    function answer(btn) {
      if (locked) return; locked = true;
      const ok = !!btn && btn.dataset.id === q.c.id;
      $$('.tower-q .opt').forEach(b => { if (b.dataset.id === q.c.id) b.classList.add('correct'); });
      if (btn && !ok) btn.classList.add('wrong');
      if (ok) {
        floor++; combo++; SFX.play('levelUp', floor);
        if (combo % 5 === 0 && lives < 3) { lives++; toast('🎁 Đúng liền 5 câu: +1 mạng!'); setTimeout(() => SFX.play('heart'), 180); }
        setTimeout(nextQ, 450);
      } else {
        lives--; combo = 0; $('#lives').innerHTML = livesHTML();
        SFX.play('wrong'); SFX.buzz(lives > 0 ? 80 : [80, 60, 160]);
        toast(btn ? `Đáp án: ${qa(q.c, q.dirn).a}` : `⏰ Hết giờ! Đáp án: ${qa(q.c, q.dirn).a}`, 1400);
        setTimeout(() => lives > 0 ? nextQ() : over(), 1500);
      }
    }
    timer = setInterval(() => {
      const tb = $('#tb'); if (!tb || locked) return;
      const left = 1 - (performance.now() - tStart) / tLimit;
      tb.style.width = Math.max(0, left) * 100 + '%';
      tb.classList.toggle('hurry', left < .3);
      const sec = Math.ceil(left * tLimit / 1000);
      if (left < .3 && left > 0 && sec !== lastTick) { lastTick = sec; SFX.play('tick'); }
      if (left <= 0) answer(null);
    }, 50);
    function over() {
      stop();
      const isRecord = !set.bestTower || floor > set.bestTower;
      setTimeout(() => SFX.play(isRecord && floor > 0 ? 'win' : 'lose'), 150);
      if (isRecord && floor > 0) set.bestTower = floor;
      set.studied = Date.now(); save(); markStudied();
      app.innerHTML = `${back}
        <div class="card empty" style="margin-top:12px">
          <div class="big">${isRecord && floor > 0 ? '🏆' : '🧱'}</div>
          <h2>Bạn đã leo tới tầng ${floor}</h2>
          <p>${isRecord && floor > 0 ? 'Kỷ lục mới!' : set.bestTower ? `Kỷ lục của bạn: tầng ${set.bestTower}` : 'Thử lại nhé!'}</p>
          <button class="btn btn-primary" id="again">Leo lại</button>
        </div>`;
      $('#again').onclick = play;
    }
    nextQ();
  }
  intro();
}

/* ============ Khởi động ============ */
renderStreak();
route();
recoverFromMirror().then(() => { if (!db.fresh) save(); });
requestPersist();
setTimeout(gcImages, 4000);
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', () => toast('Đã cập nhật Thẻ Nhớ phiên bản mới ✨'));
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js').catch(() => { });
}
