/** 처음 준비 — 함께하기 (로그인하고 시작한 사람만) */
import { el, esc, setTheme, topRow, helpButton, bindHelp } from '../ui.js';
import { isLinked } from '../sync-meta.js';
import { joinForm, makeForm, shareInvite, shareLabel } from '../group-ui.js';

const ROLES = [
  ['member', '따르미로', '이끄미에게 받은 초대 코드로 모임에 들어갑니다'],
  ['leader', '이끄미로', '모임을 만들고 따르미들에게 초대 코드를 보냅니다'],
  ['solo', '혼자서', '나중에 모임에 들어갈 수도 있습니다'],
];

export default function renderRole({ navigateTo, replaceTo }) {
  if (!isLinked()) { replaceTo('#times'); return null; }
  setTheme('paper');
  const s = el(`<div>
    ${topRow({ title: '함께하기', left: '', right: helpButton('group') })}
    <main class="form">
      <h1 class="h1">어떻게 함께하시겠어요?</h1>
      <div class="opts" role="radiogroup" aria-label="함께하기">
        ${ROLES.map(([id, a, b]) => `<button class="opt" role="radio" data-role="${id}" aria-checked="false"><i aria-hidden="true"></i><span><b>${a}</b><small>${b}</small></span></button>`).join('')}
      </div>
      <div id="role-panel"></div>
      <div class="form-push"><button class="btn" id="btn-next" hidden>다음</button></div>
    </main>
  </div>`);
  const panel = s.querySelector('#role-panel'), next = s.querySelector('#btn-next');
  const settle = (html) => {
    panel.replaceChildren(el(html));
    s.querySelectorAll('.opt').forEach(o => { o.disabled = true; if (o.getAttribute('aria-checked') !== 'true') o.hidden = true; });
    next.hidden = false;
  };
  s.querySelectorAll('.opt').forEach(o => o.addEventListener('click', () => {
    s.querySelectorAll('.opt').forEach(x => x.setAttribute('aria-checked', String(x === o)));
    const role = o.dataset.role;
    next.hidden = role !== 'solo';
    if (role === 'solo') { panel.replaceChildren(); return; }
    if (role === 'member') {
      panel.replaceChildren(joinForm(info => settle(`<div class="code-card"><div><p class="h2">${esc(info.name)}</p><p class="tiny">${esc(info.leaderName || '')} 이끄미의 모임에 들어왔습니다</p></div></div>`)));
    } else {
      panel.replaceChildren(makeForm(g => {
        settle(`<div><div class="code-card"><div><p class="tiny">${esc(g.name)} 초대 코드</p><p class="code">${esc(g.code)}</p></div><button class="btn btn-small" id="role-share">${shareLabel()}</button></div>
          <p class="sub" style="margin-top:14px">따르미들에게 이 코드를 보내 주세요. 나중에 아래쪽 '모임'에서도 다시 보낼 수 있습니다.</p></div>`);
        panel.querySelector('#role-share').addEventListener('click', () => shareInvite(g));
      }));
    }
    panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }));
  next.addEventListener('click', () => navigateTo('#times'));
  bindHelp(s);
  return s;
}
