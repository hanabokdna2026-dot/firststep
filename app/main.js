/**
 * 풍성한 첫걸음 — 앱이 시작되는 곳
 *
 * 주소 끝(#)으로 화면을 고름:
 *   #welcome                      첫 화면
 *   #account/start · #role · #times   처음 준비 (가입 · 함께하기 · 만날 시간)
 *   #home  · #home/과/날           오늘 · 다른 날
 *   #read/때/과/날/단계             읽기 · 들여다보기 · 머물기 · 기도 · 마침
 *   #journey · #record · #group    여정 · 기록 · 모임
 *   #letter/모임/글 · #write/모임    글과 답장 · 글 쓰기
 *   #settings · #account · #help   설정 · 계정과 모임 · 사용법
 */

import Storage from './storage.js';
import { applyTextSize, openSheet } from './ui.js';
import { isLinked } from './sync-meta.js';

const SCREENS = {
  welcome: () => import('./screens/welcome.js'),
  account: () => import('./screens/account.js'),
  role: () => import('./screens/role.js'),
  times: () => import('./screens/times.js'),
  home: () => import('./screens/home.js'),
  read: () => import('./screens/flow.js'),
  journey: () => import('./screens/journey.js'),
  record: () => import('./screens/record.js'),
  group: () => import('./screens/group.js'),
  letter: () => import('./screens/letter.js'),
  write: () => import('./screens/write.js'),
  settings: () => import('./screens/settings.js'),
  help: () => import('./screens/help-page.js'),
};
// 처음 준비를 마치지 않았어도 열 수 있는 화면
const OPEN = new Set(['welcome', 'account', 'role', 'times', 'help']);

const cleanups = [];
window.registerScreenCleanup = (fn) => { if (typeof fn === 'function') cleanups.push(fn); };
function runCleanups() {
  while (cleanups.length) {
    try { cleanups.pop()(); } catch (e) { console.warn('화면 정리 실패:', e); }
  }
}

export function navigateTo(hash) {
  if (window.location.hash !== hash) window.location.hash = hash;
  else render();
}
// 뒤로 가기 단추에 남지 않게 옮겨 감
export function replaceTo(hash) {
  history.replaceState(null, '', hash);
  render();
}

let turn = 0;
let lastHash = null;
async function render() {
  const mine = ++turn;
  const hash = window.location.hash || '#home';
  const [name, ...params] = decodeURIComponent(hash.slice(1)).split('/');
  const done = Storage.isOnboardingDone();
  if (!SCREENS[name] || (!done && !OPEN.has(name))) {
    replaceTo(done ? '#home' : '#welcome');
    return;
  }
  const app = document.getElementById('app');
  runCleanups();
  try {
    const { default: draw } = await SCREENS[name]();
    if (mine !== turn) return;
    const screen = await draw({ navigateTo, replaceTo, params, stale: () => mine !== turn });
    if (mine !== turn || !screen) return;
    app.replaceChildren(screen);
    if (screen.afterMount) screen.afterMount();
    if (hash !== lastHash) window.scrollTo(0, 0);
    lastHash = hash;
  } catch (e) {
    if (mine !== turn) return;
    console.error('화면을 열지 못함:', e);
    app.innerHTML = `<div class="loading"><p class="h2">화면을 열지 못했습니다</p>
      <p class="sub" style="margin-top:10px">인터넷 연결을 확인하고 다시 열어 주세요.</p>
      <button class="btn-text" id="again" style="margin-top:14px">다시 열기</button></div>`;
    app.querySelector('#again').addEventListener('click', () => window.location.reload());
  }
}

async function start() {
  applyTextSize();
  window.addEventListener('hashchange', render);

  // 다른 기기에서 적은 글이 내려오면 보고만 있는 화면은 다시 그림
  // (글을 적는 중이면 그대로 둠)
  window.addEventListener('firststep:synced', () => {
    const typing = document.activeElement && /^(TEXTAREA|INPUT)$/.test(document.activeElement.tagName);
    if (!typing && !document.querySelector('.sheet, .helpv') && /^#(home|journey|record|group)(\/|$)/.test(window.location.hash)) render();
  });

  // 로그인한 기기라면 다른 기기에서 한 것을 먼저 받아 옴 (느리면 3초만 기다림)
  if (isLinked()) {
    try {
      const cloud = await import('./cloud.js');
      await Promise.race([cloud.syncNow({ reason: 'start' }), new Promise(r => setTimeout(r, 3000))]);
    } catch (e) { console.warn('시작할 때 맞추기 실패:', e); }
  }

  // 예전 앱을 쓰던 분이 새 앱을 처음 여는지 (이 표시는 catch-up.js가 남김)
  const { catchUpMissedDays, isFresh } = await import('./catch-up.js');
  const cameFromOld = Storage.isOnboardingDone() && !isFresh();
  if (Storage.isOnboardingDone()) {
    try { await catchUpMissedDays(); } catch (e) { console.warn('날짜 맞추기 실패:', e); }
  }
  if (Storage.isPushEnabled() && Storage.getPushToken()) {
    import('./push-notifications.js').then(p => p.updateMeetingTimes()).catch(() => {});
  }

  if (!window.location.hash || window.location.hash === '#') {
    history.replaceState(null, '', Storage.isOnboardingDone() ? '#home' : '#welcome');
  }
  await render();
  if (cameFromOld && /^#home/.test(window.location.hash)) tellNew();
}

// 쓰던 분들께 한 번만
function tellNew() {
  const s = openSheet(`<h2 class="sheet-title">앱이 새로워졌습니다</h2>
    <p class="sheet-text">적어 두신 글과 진도는 그대로 있습니다. 화면이 바뀌었고, 말씀 담기와 모임 글이 새로 생겼습니다. 바뀐 모습은 사용법에서 그림으로 보실 수 있습니다.</p>
    <button class="btn" id="new-help">사용법 보기</button><button class="btn-text btn-wide" data-close>바로 시작하기</button>`, { label: '앱이 새로워졌습니다' });
  s.$('#new-help').addEventListener('click', () => { s.close(); import('./help.js').then(h => h.openHelp()); });
}

start();
