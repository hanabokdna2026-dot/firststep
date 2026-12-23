/** 이끄미가 글 쓰기 (#write/모임) */
import { el, esc, setTheme, topRow, toast, helpButton, bindHelp, autoGrow } from '../ui.js';
import { isLinked } from '../sync-meta.js';

const DRAFT = 'firststep-draft:';

export default async function renderWrite({ navigateTo, replaceTo, params }) {
  const gid = params[0];
  if (!isLinked() || !gid) { replaceTo('#group'); return null; }
  setTheme('paper');
  const c = await import('../cloud.js');
  const g = await c.getGroupProgress(gid);
  if (!g) { replaceTo('#group'); return null; }
  let draft = '';
  try { draft = localStorage.getItem(DRAFT + gid) || ''; } catch (e) { /* 없음 */ }
  const n = g.members.length;
  const s = el(`<div class="flow">
    <header class="flow-top">${topRow({ title: '글 쓰기', left: 'close', right: helpButton('letters') })}</header>
    <main class="flow-main">
      <label class="sub" for="letter" style="display:block">${esc(g.name)} 따르미 ${n}명에게 보냅니다</label>
      <textarea class="open-area" id="letter" rows="8" maxlength="2000" style="font-size:21px;min-height:240px" placeholder="이번 주에 읽는 말씀 이야기나 만날 약속을 적어 보세요">${esc(draft)}</textarea>
    </main>
    <footer class="flow-foot has-line">
      <button class="swrow" id="notify" role="switch" aria-checked="true" style="padding:0 4px;min-height:52px;font-size:16px">휴대폰 알림도 보내기<span class="sw"></span></button>
      <p class="tiny" style="margin:0 4px 12px">알림을 켜 둔 따르미에게만 갑니다. 글 내용은 알림에 나오지 않아요.</p>
      <button class="btn" id="send">보내기</button>
    </footer></div>`);
  const ta = s.querySelector('#letter'), send = s.querySelector('#send'), sw = s.querySelector('#notify');
  autoGrow(ta);
  ta.addEventListener('input', () => { try { localStorage.setItem(DRAFT + gid, ta.value); } catch (e) { /* 무시 */ } });
  sw.addEventListener('click', () => sw.setAttribute('aria-checked', String(sw.getAttribute('aria-checked') !== 'true')));
  s.querySelector('[data-act="close"]').addEventListener('click', () => navigateTo('#group/' + gid));
  send.addEventListener('click', async () => {
    if (!ta.value.trim()) { ta.focus(); return; }
    send.disabled = true;
    try {
      await c.sendLetter(gid, ta.value, sw.getAttribute('aria-checked') === 'true');
      try { localStorage.removeItem(DRAFT + gid); } catch (e) { /* 무시 */ }
      toast('글을 보냈습니다');
      navigateTo('#group/' + gid);
    } catch (e) { toast(c.authMessage(e)); send.disabled = false; }
  });
  bindHelp(s);
  return s;
}
