/** 모임 화면 조각 — 처음 시작할 때, 모임 탭, 계정 화면이 함께 씀 */
import Storage from './storage.js';
import { el, esc, icon, openSheet, toast } from './ui.js';

/** 초대 코드로 모임 찾기 */
async function findGroup(cloud, raw) {
  const code = cloud.normalizeCode(raw);
  if (code.length !== 6) return { error: '초대 코드는 여섯 자리입니다.' };
  try {
    return { info: await cloud.lookupGroup(code) };
  } catch (e) {
    const missing = e && (e.code === 'app/no-group' || e.code === 'app/bad-code');
    return { error: missing ? '이 코드로 된 모임이 없습니다. 다시 확인해 주세요.' : cloud.authMessage(e) };
  }
}

/** 들어가기 전에 이끄미에게 무엇이 보이는지 알리고 동의를 받음 */
function openJoinSheet(cloud, info) {
  return new Promise(resolve => {
    let joined = false;
    const li = (ok, t) => `<li>${icon(ok ? 'check' : 'close', 20)}<span>${t}</span></li>`;
    const s = openSheet(`
      <h2 class="sheet-title">'${esc(info.name)}'에 들어갈까요?</h2>
      <p class="sheet-text">${esc(info.leaderName || '이끄미')} 이끄미에게 보이는 것</p>
      <ul class="sheet-list">${li(1, '이름')}${li(1, '지금 몇 과 몇째 날인지')}${li(1, '지난 7일 동안 아침, 낮, 저녁을 했는지')}${li(1, '마지막으로 앱을 연 날')}</ul>
      <p class="sheet-text" style="margin-top:14px">보이지 않는 것</p>
      <ul class="sheet-list">${li(0, '담은 말씀, 질문에 적은 글, 기도')}</ul>
      <label class="chk" style="margin-top:10px"><input type="checkbox" id="c-share"><i>${icon('check', 14)}</i><span>위 내용을 이끄미와 나누는 데 동의합니다</span></label>
      <p class="err" id="sheet-err" role="alert" style="margin-top:4px"></p>
      <button class="btn" id="sheet-ok" style="margin-top:6px">들어가기</button>
      <button class="btn-text btn-wide" data-close>그만두기</button>`, { label: '모임에 들어가기' });
    s.onClose(() => resolve(joined));
    s.$('#sheet-ok').addEventListener('click', async () => {
      if (!s.$('#c-share').checked) { s.$('#sheet-err').textContent = '동의해 주셔야 들어갈 수 있습니다.'; return; }
      s.$('#sheet-ok').disabled = true;
      try {
        await cloud.joinGroup(info.code, true);
        joined = true;
        s.close();
      } catch (e) {
        s.$('#sheet-err').textContent = cloud.authMessage(e);
        s.$('#sheet-ok').disabled = false;
      }
    });
  });
}

const loadCloud = () => import('./cloud.js');

/** 초대 코드 넣는 칸 */
export function joinForm(onJoined) {
  const f = el(`<div><label class="fld" for="join-code">초대 코드</label>
    <input class="line-input is-code" id="join-code" maxlength="7" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="이끄미에게 받은 여섯 자리">
    <p class="err" id="join-err" role="alert"></p>
    <button class="btn" id="join-go">모임에 들어가기</button></div>`);
  const err = f.querySelector('#join-err'), go = f.querySelector('#join-go'), input = f.querySelector('#join-code');
  const run = async () => {
    err.textContent = '';
    go.disabled = true;
    try {
      const cloud = await loadCloud();
      const found = await findGroup(cloud, input.value);
      if (found.error) err.textContent = found.error;
      else if (await openJoinSheet(cloud, found.info)) { onJoined(found.info); return; }
    } catch (e) { err.textContent = '인터넷 연결을 확인해 주세요.'; }
    go.disabled = false;
  };
  go.addEventListener('click', run);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
  return f;
}

/** 모임 만드는 칸 */
export function makeForm(onMade) {
  const needName = !Storage.getUserName();
  const f = el(`<div>${needName ? '<label class="fld" for="make-me">내 이름</label><input class="line-input" id="make-me" maxlength="20" autocomplete="off" placeholder="따르미들에게 보이는 이름">' : ''}
    <label class="fld" for="make-name">모임 이름</label>
    <input class="line-input" id="make-name" maxlength="30" autocomplete="off" placeholder="예: 화요 소그룹">
    <p class="err" id="make-err" role="alert"></p>
    <button class="btn" id="make-go">모임 만들기</button></div>`);
  const err = f.querySelector('#make-err'), go = f.querySelector('#make-go');
  go.addEventListener('click', async () => {
    err.textContent = '';
    const me = needName ? f.querySelector('#make-me').value.trim() : '';
    const name = f.querySelector('#make-name').value.trim();
    if (needName && !me) { err.textContent = '따르미들에게 보이는 이름을 적어 주세요.'; return; }
    if (!name) { err.textContent = '모임 이름을 적어 주세요.'; return; }
    if (me) Storage.setUserName(me);
    go.disabled = true;
    try {
      const cloud = await loadCloud();
      onMade(await cloud.createGroup(name));
    } catch (e) {
      err.textContent = e && e.code ? (await loadCloud()).authMessage(e) : '인터넷 연결을 확인해 주세요.';
      go.disabled = false;
    }
  });
  return f;
}

/** 초대 코드 나누기 — 휴대폰이면 보내기 창(카톡 등), 아니면 복사 */
export async function shareInvite(group) {
  const text = `풍성한 첫걸음 '${group.name}' 모임에 초대합니다.\n초대 코드: ${group.code}\n\n`
    + `1. 아래 주소로 앱을 엽니다.\n2. '로그인하고 시작하기'를 누르고 가입합니다.\n3. '따르미로'를 고르고 코드를 넣습니다.\n`
    + `(이미 쓰고 계시면 아래쪽 '모임'에서 코드를 넣으세요.)\n\nhttps://hanabokdna2026-dot.github.io/firststep/`;
  if (navigator.share) {
    try { await navigator.share({ text }); } catch (e) { /* 그만둠 */ }
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    toast('초대 글을 복사했습니다');
  } catch (e) {
    openSheet(`<h2 class="sheet-title">초대 코드</h2><p class="code" style="margin:12px 4px 0">${esc(group.code)}</p><button class="btn" data-close>닫기</button>`, { label: '초대 코드' });
  }
}
export const shareLabel = () => (navigator.share ? '초대 코드 보내기' : '초대 글 복사');

/** "오늘", "어제", "3일 전", 한 주가 넘으면 날짜 */
export function whenText(ms) {
  const f = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(d);
  const diff = Math.round((new Date(f(new Date()) + 'T00:00:00Z') - new Date(f(new Date(ms)) + 'T00:00:00Z')) / 86400000);
  if (diff <= 0) {
    const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit' }).format(new Date(ms)).split(':').map(Number);
    return `오늘 ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(m).padStart(2, '0')}`;
  }
  if (diff === 1) return '어제';
  if (diff < 7) return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', weekday: 'long' }).format(new Date(ms));
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' }).format(new Date(ms));
}
/** "어제 보낸 글", "월요일에 보낸 글" */
export const sentText = (ms) => { const w = whenText(ms); return `${w}${w === '어제' ? '' : '에'} 보낸 글`; };
