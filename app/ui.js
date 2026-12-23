/**
 * 화면 조각 — 그림, 단추, 아래에서 올라오는 창, 짧은 알림
 */

import Storage from './storage.js';

export function esc(text) {
  return String(text == null ? '' : text).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}
export const br = (text) => esc(text).replace(/\n/g, '<br>');

// ------------------------------------------------------------
// 선으로 그린 그림
// ------------------------------------------------------------
const PATHS = {
  close: '<path d="M5 5l14 14M19 5L5 19"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  down: '<path d="M5 9l7 7 7-7"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  settings: '<path d="M4 8h9M19 8h1M4 16h1M11 16h9"/><circle cx="16" cy="8" r="2.6"/><circle cx="8" cy="16" r="2.6"/>',
  help: '<circle cx="12" cy="12" r="9.2"/><path d="M9.4 9.6a2.7 2.7 0 1 1 3.9 2.5c-.9.5-1.3 1-1.3 1.9"/><path d="M12 17.1v.1"/>',
  sound: '<path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M16.5 9a4.5 4.5 0 0 1 0 6"/>',
  mute: '<path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M17 10l4 4M21 10l-4 4"/>',
  today: '<circle cx="12" cy="12" r="6.5"/>',
  path: '<circle cx="5.5" cy="6" r="2.6"/><circle cx="12" cy="6" r="2.6"/><circle cx="18.5" cy="6" r="2.6"/><circle cx="5.5" cy="13" r="2.6"/><circle cx="12" cy="13" r="2.6"/><circle cx="18.5" cy="13" r="2.6"/><circle cx="5.5" cy="20" r="2.6"/>',
  note: '<path d="M4 6h16M4 12h16M4 18h9"/>',
  group: '<circle cx="8.5" cy="12" r="5.5"/><circle cx="15.5" cy="12" r="5.5"/>',
  bell: '<path d="M6 17V11a6 6 0 0 1 12 0v6"/><path d="M4 17h16M10.5 20.5h3"/>',
  phone: '<rect x="6.5" y="2.8" width="11" height="18.4" rx="2.6"/><path d="M12 7.5v6M9.4 11.1L12 13.7l2.6-2.6"/>',
  key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h8.5M17.5 12v3.2"/>',
};
export function icon(name, size = 24, filled = false) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${size <= 18 ? 2.4 : 1.9}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
}

/** 하루가 차오르는 동그라미 — 0 빈 원, 1 초승, 2 불룩, 3 보름 */
export function phase(n, size, cls = '') {
  const c = size / 2, r = c - 1.5, k = (r * 0.42).toFixed(2);
  let s = `<svg class="ph ${n ? 'ph-on' : ''} ${cls}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle class="ph-line" cx="${c}" cy="${c}" r="${r}"/>`;
  const outer = `M ${c} ${c - r} A ${r} ${r} 0 0 1 ${c} ${c + r}`;
  if (n === 1) s += `<path class="ph-fill" d="${outer} A ${k} ${r} 0 0 0 ${c} ${c - r} Z"/>`;
  if (n === 2) s += `<path class="ph-fill" d="${outer} A ${k} ${r} 0 0 1 ${c} ${c - r} Z"/>`;
  if (n === 3) s += `<circle class="ph-fill" cx="${c}" cy="${c}" r="${r + 0.75}"/>`;
  return s + '</svg>';
}

// ------------------------------------------------------------
// 화면 만들기
// ------------------------------------------------------------
const THEME = { morning: '#D8E9FA', midday: '#93CBF8', evening: '#1B2E5C', nightpaper: '#111F43', paper: '#FFFFFF' };
export function setTheme(name) {
  document.documentElement.dataset.theme = name;
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', THEME[name] || THEME.paper);
}

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

/** 위쪽 줄 — 왼쪽 단추(닫기·뒤로), 제목(또는 가운데에 넣을 것), 오른쪽 단추들 */
export function topRow({ title = '', middle = '', left = 'close', leftLabel, right = '' }) {
  return `<div class="top ${middle ? 'has-middle' : ''}">
    <div class="top-side">${left ? `<button class="ib" data-act="${left}" aria-label="${leftLabel || (left === 'back' ? '뒤로' : '닫기')}">${icon(left)}</button>` : ''}</div>
    ${middle || `<p class="top-title">${esc(title)}</p>`}
    <div class="top-side top-right">${right}</div>
  </div>`;
}
export const helpButton = (topic) => `<button class="ib" data-help="${topic || ''}" aria-label="사용법 보기">${icon('help')}</button>`;

/** 화면 안의 '?' 단추를 사용법에 이어 줌 */
export function bindHelp(root) {
  root.querySelectorAll('[data-help]').forEach(b => b.addEventListener('click', async () => {
    const { openHelp } = await import('./help.js');
    openHelp(b.dataset.help || null);
  }));
}

/** 글을 적는 만큼 칸이 길어지게 */
export function autoGrow(ta) {
  const fit = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
  ta.addEventListener('input', fit);
  requestAnimationFrame(fit);
}

/** 적는 대로 저장 — 화면을 닫아도 글이 남게. flush()를 부르면 바로 저장. */
export function autoSave(ta, save) {
  let t = null;
  const flush = () => { if (t) clearTimeout(t); t = null; save(ta.value); };
  ta.addEventListener('input', () => { if (t) clearTimeout(t); t = setTimeout(flush, 500); });
  ta.addEventListener('blur', flush);
  if (window.registerScreenCleanup) window.registerScreenCleanup(() => { if (t) flush(); });
  return flush;
}

// ------------------------------------------------------------
// 아래에서 올라오는 창
// ------------------------------------------------------------
export function openSheet(html, { label = '' } = {}) {
  const back = document.activeElement;
  const node = el(`<div class="sheet"><div class="sheet-panel" role="dialog" aria-modal="true" aria-label="${esc(label)}" tabindex="-1">${html}</div></div>`);
  document.body.appendChild(node);
  requestAnimationFrame(() => node.classList.add('is-open'));
  node.querySelector('.sheet-panel').focus({ preventScroll: true });
  const listeners = [];
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('hashchange', close);
    node.classList.remove('is-open');
    setTimeout(() => node.remove(), 220);
    if (back && back.focus) back.focus({ preventScroll: true });
    listeners.forEach(fn => fn());
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  window.addEventListener('hashchange', close);
  node.addEventListener('click', (e) => { if (e.target === node || e.target.closest('[data-close]')) close(); });
  return { node, close, onClose: (fn) => listeners.push(fn), $: (q) => node.querySelector(q) };
}

/** 물어보기 — 예면 true */
export function ask({ title, text = '', ok = '확인', cancel = '그만두기', danger = false }) {
  return new Promise(resolve => {
    let answer = false;
    const s = openSheet(`
      <h2 class="sheet-title">${esc(title)}</h2>
      ${text ? `<p class="sheet-text">${br(text)}</p>` : ''}
      <button class="btn ${danger ? 'btn-danger' : ''}" id="ask-ok">${esc(ok)}</button>
      <button class="btn-text btn-wide" data-close>${esc(cancel)}</button>`, { label: title });
    s.$('#ask-ok').addEventListener('click', () => { answer = true; s.close(); });
    s.onClose(() => resolve(answer));
  });
}

export function toast(message) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const t = el(`<div class="toast" role="status">${esc(message)}</div>`);
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('is-open'));
  setTimeout(() => t.classList.remove('is-open'), 2400);
  setTimeout(() => t.remove(), 2700);
}

// ------------------------------------------------------------
// 글자와 번역
// ------------------------------------------------------------
export function applyTextSize() {
  document.body.setAttribute('data-size', Storage.getTextSize());
}
const TRANSLATIONS = [['saebeon', '새번역'], ['gaeyeok', '개역개정']];
/** 읽는 화면 맨 위에 늘 보이는 번역 단추 — 누르면 바로 바뀜 */
export const translationToggle = () => {
  const tr = Storage.getTranslation();
  return `<div class="tr" role="group" aria-label="번역">${TRANSLATIONS.map(([id, name]) => `<button data-tr="${id}" aria-pressed="${id === tr}"><span>${name}</span></button>`).join('')}</div>`;
};
export function typeControls({ translation = true } = {}) {
  const tr = Storage.getTranslation(), size = Storage.getTextSize();
  return `
    ${translation ? `<h2 class="sheet-title">번역</h2>
    <div class="pair" role="group" aria-label="번역">
      ${TRANSLATIONS.map(([id, name]) => `<button class="pick" data-tr="${id}" aria-pressed="${id === tr}">${name}</button>`).join('')}
    </div>` : ''}
    <h2 class="sheet-title ${translation ? 'sheet-title-2' : ''}">글자 크기</h2>
    <div class="sizes" role="group" aria-label="글자 크기">
      ${[1, 2, 3, 4, 5].map(n => `<button data-size-pick="${n}" aria-pressed="${n === size}" aria-label="${n}단계">가</button>`).join('')}
    </div>`;
}
export function bindTypeControls(root, onChange) {
  root.querySelectorAll('[data-tr]').forEach(b => b.addEventListener('click', () => {
    Storage.setTranslation(b.dataset.tr);
    root.querySelectorAll('[data-tr]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    if (onChange) onChange('translation');
  }));
  root.querySelectorAll('[data-size-pick]').forEach(b => b.addEventListener('click', () => {
    Storage.setTextSize(b.dataset.sizePick);
    applyTextSize();
    root.querySelectorAll('[data-size-pick]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    if (onChange) onChange('size');
  }));
}
export function openTypeSheet({ translation = true } = {}) {
  const s = openSheet(typeControls({ translation }) + '<button class="btn" data-close>이대로 읽기</button>', { label: translation ? '글자와 번역' : '글자 크기' });
  s.node.classList.add('sheet-light');
  bindTypeControls(s.node);
  return s;
}
