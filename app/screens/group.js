/**
 * 모임 (#group, #group/{모임}, #group/join, #group/make)
 *
 * 이끄미: 보낸 글과 답장, 따르미들의 지난 7일
 * 따르미: 이끄미의 글, 내 답장(이끄미만 봄)
 */
import { el, esc, icon, phase, setTheme, topRow, ask, toast, helpButton, bindHelp, autoGrow } from '../ui.js';
import { tabs, bindTabs } from '../tabs.js';
import { isLinked, getGroupId, hasNews } from '../sync-meta.js';
import { getTodayISO } from '../time.js';
import { joinForm, makeForm, shareInvite, shareLabel, whenText, sentText } from '../group-ui.js';

const drafts = new Map();   // 쓰다 만 답장 — 화면을 다시 그려도 남게
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export default async function renderGroup(ctx) {
  const { navigateTo, params, stale } = ctx;
  setTheme('paper');
  if (params[0] === 'join' || params[0] === 'make') return renderNew(ctx, params[0]);

  const s = el(`<div><div id="grp"><p class="loading">불러오는 중</p></div>${tabs('group')}</div>`);
  bindTabs(s, navigateTo);
  const box = s.querySelector('#grp');
  if (!isLinked()) { drawEmpty(false); return s; }

  (async () => {
    let c, mine = null, led = [];
    try {
      c = await import('../cloud.js');
      if (!await c.getUser()) { drawEmpty(false); return; }
      [mine, led] = await Promise.all([c.getMyGroup(), c.getLedGroups()]);
    } catch (e) {
      box.innerHTML = '<main class="page"><h1 class="h1">모임</h1><p class="sub" style="margin-top:12px">인터넷에 연결되면 모임을 보여 드립니다.</p></main>';
      return;
    }
    if (stale()) return;
    const all = [...led.map(g => ({ ...g, lead: true })), ...(mine ? [{ ...mine, lead: false }] : [])];
    if (!all.length) { drawEmpty(true); return; }
    const g = all.find(x => x.gid === params[0]) || all[0];
    const sw = all.length > 1 ? `<div class="gr-switch" role="group" aria-label="모임 고르기">${all.map(x => `<button data-gid="${esc(x.gid)}" aria-pressed="${x.gid === g.gid}">${esc(x.name)}</button>`).join('')}</div>` : '';
    try {
      if (g.lead) await drawLeader(c, g, sw); else await drawMember(c, g, sw);
    } catch (e) {
      if (!stale()) box.innerHTML = `<main class="page">${sw}<h1 class="h1">${esc(g.name)}</h1><p class="sub" style="margin-top:12px">모임을 불러오지 못했습니다. ${esc(c.authMessage(e))}</p></main>`;
    }
    if (stale()) return;
    if (!hasNews()) s.querySelectorAll('.tabs .dot').forEach(d => d.remove());   // 다 읽었으니 노란 점을 지움
    box.querySelectorAll('.gr-switch [data-gid]').forEach(b => b.addEventListener('click', () => navigateTo('#group/' + b.dataset.gid)));
    bindHelp(box);
  })();
  return s;

  function drawEmpty(signedIn) {
    box.innerHTML = `<main class="page">
      <div class="page-head"><h1 class="h1">함께 걷기</h1>${helpButton('group')}</div>
      <p style="margin-top:10px;line-height:1.7">모임에 들어가면 이끄미가 보내는 글을 받고 답장할 수 있습니다. 이끄미는 따르미들이 얼마나 읽었는지 볼 수 있습니다.</p>
      <div class="rows" style="margin-top:18px">
        <button class="row" data-new="join"><span>초대 코드로 들어가기</span><span>${icon('next', 20)}</span></button>
        <button class="row" data-new="make"><span>새 모임 만들기</span><span>${icon('next', 20)}</span></button>
      </div>
      ${signedIn ? '' : '<p class="tiny" style="margin-top:16px">먼저 로그인하셔야 합니다. 누르시면 가입 화면으로 안내해 드립니다.</p>'}</main>`;
    box.querySelectorAll('[data-new]').forEach(b => b.addEventListener('click', () => navigateTo(signedIn ? '#group/' + b.dataset.new : '#account')));
    bindHelp(box);
  }

  // ------------------------------------------------------------
  // 이끄미
  // ------------------------------------------------------------
  async function drawLeader(c, g, sw) {
    const [info, letters] = await Promise.all([c.getGroupProgress(g.gid), c.getLetters(g.gid)]);
    if (!info) { drawEmpty(true); return; }
    const last = letters[0];
    const replies = last ? await c.getReplies(g.gid, last.pid, true) : [];
    if (stale()) return;
    const fromMembers = replies.filter(r => r.from === 'member');
    const today = getTodayISO();
    const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
    const members = info.members.slice().sort((a, b) => String(b.lastActive).localeCompare(String(a.lastActive)) || String(a.name).localeCompare(String(b.name)));
    const seen = Math.max(0, ...info.members.map(m => m.lr || 0));

    box.innerHTML = `
      <section class="gr-sky">${sw}
        <div class="page-head"><h1 class="h1">${esc(info.name)}</h1>${helpButton('letters')}</div>
        ${last ? `<p class="gr-when" style="margin-top:14px">${sentText(last.at)}</p><p class="gr-letter is-short">${esc(last.text)}</p>`
          : `<p style="margin-top:10px;line-height:1.7">${members.length ? '따르미들에게 첫 글을 보내 보세요. 이번 주에 읽는 말씀이나 만날 약속을 적으시면 됩니다.' : '초대 코드를 보내면 따르미들이 이 모임에 들어옵니다.'}</p>`}
        <div class="gr-acts">${last ? `<button class="btn-text" id="read-replies">${fromMembers.length ? `답장 ${fromMembers.length}개 읽기` : '글 열어 보기'}</button>` : '<span></span>'}
          <button class="btn btn-small" id="write">글 쓰기</button></div>
      </section>
      <main class="gr-body">
        <div class="code-card" style="margin:0 0 30px"><div><p class="tiny">초대 코드</p><p class="code grp-code">${esc(info.code)}</p></div><button class="btn btn-small" id="grp-share">${shareLabel()}</button></div>
        <h2 class="h2">지난 7일</h2>
        <p class="tiny" style="margin-top:4px">읽은 만큼 채워집니다. 따르미가 적은 글은 보이지 않아요.</p>
        <ul style="margin-top:4px">${members.map(m => memberRow(m, days, today)).join('') || '<li class="sub" style="padding:18px 0">아직 들어온 따르미가 없습니다.</li>'}</ul>
        ${letters.length > 1 ? `<h2 class="h2 sec">지난 글</h2><div style="margin-top:8px">${letters.slice(1).map(oldRow).join('')}</div>` : ''}
        <details class="more" style="margin:36px 0 0"><summary>모임 관리</summary>
          ${members.map(m => `<div class="row" style="cursor:default"><span>${esc(m.name || '이름 없음')}</span><button class="btn-text grp-remove" data-uid="${esc(m.uid)}" data-name="${esc(m.name || '')}">내보내기</button></div>`).join('')}
          <button class="btn-text" id="grp-delete" style="margin-top:12px;color:#B3261E">이 모임 없애기</button>
        </details>
      </main>`;
    c.markSeen(g.gid, seen);
    const $ = (q) => box.querySelector(q);
    if (last) $('#read-replies').addEventListener('click', () => navigateTo(`#letter/${g.gid}/${last.pid}`));
    $('#write').addEventListener('click', () => navigateTo('#write/' + g.gid));
    $('#grp-share').addEventListener('click', () => shareInvite(info));
    box.querySelectorAll('.old').forEach(b => b.addEventListener('click', () => navigateTo(`#letter/${g.gid}/${b.dataset.pid}`)));
    box.querySelectorAll('.grp-remove').forEach(b => b.addEventListener('click', async () => {
      if (!await ask({ title: `${b.dataset.name}님을 내보낼까요?`, text: '이 모임에서 주고받은 답장이 지워지고, 진행 상황이 더 보이지 않습니다. 그분이 적은 글은 그분 휴대폰에 그대로 있습니다.', ok: '내보내기', danger: true })) return;
      try { await c.removeMember(g.gid, b.dataset.uid); toast('내보냈습니다'); } catch (e) { toast(c.authMessage(e)); }
      navigateTo(window.location.hash);
    }));
    $('#grp-delete').addEventListener('click', async () => {
      if (!await ask({ title: `'${info.name}'을 없앨까요?`, text: '초대 코드와 보낸 글, 답장이 모두 지워지고 되돌릴 수 없습니다. 따르미들이 적은 글은 지워지지 않습니다.', ok: '모임 없애기', danger: true })) return;
      try { await c.deleteGroup(g.gid); toast('모임을 없앴습니다'); } catch (e) { toast(c.authMessage(e)); }
      navigateTo('#group');
    });
  }

  function memberRow(m, days, today) {
    const ago = m.lastActive ? Math.round((new Date(today + 'T00:00:00Z') - new Date(m.lastActive + 'T00:00:00Z')) / 86400000) : null;
    const agoText = ago === null ? '' : ago <= 0 ? '오늘' : ago === 1 ? '어제' : `${ago}일 전`;
    return `<li class="mem"><div class="mem-top"><span class="mem-name">${esc(m.name || '이름 없음')}</span><span class="mem-place">${esc(m.place || '')}</span><span class="mem-ago">${agoText}</span></div>
      <div class="mem-week">${days.map(d => {
        const v = ((m.week || {})[d] || ''), n = new Set(v).size;
        const said = ['m', 'd', 'e'].map((k, i) => (v.includes(k) ? ['아침', '낮', '저녁'][i] : '')).filter(Boolean).join(', ') || '없음';
        const wd = WD[new Date(d + 'T00:00:00Z').getUTCDay()];
        return `<span data-day="${d}" data-done="${v}" role="img" aria-label="${wd}요일 ${said}">${phase(n, 28)}<i aria-hidden="true">${wd}</i></span>`;
      }).join('')}</div></li>`;
  }

  // ------------------------------------------------------------
  // 따르미
  // ------------------------------------------------------------
  async function drawMember(c, g, sw) {
    const letters = await c.getLetters(g.gid);
    const last = letters[0];
    const replies = last ? await c.getReplies(g.gid, last.pid, false) : [];
    if (stale()) return;
    box.innerHTML = `
      <section class="gr-sky">${sw}
        <div class="page-head"><h1 class="h1">${esc(g.name)}</h1>${helpButton('letters')}</div>
        ${last ? `<p class="gr-when" style="margin-top:14px">${esc(last.name || g.leaderName)} 이끄미, ${whenText(last.at)}</p><p class="gr-letter">${esc(last.text)}</p>`
          : `<p style="margin-top:10px;line-height:1.7">${esc(g.leaderName)} 이끄미의 모임입니다. 이끄미가 글을 보내면 여기에 나옵니다.</p>`}
      </section>
      <main class="gr-body">
        ${last ? '<div id="thread"></div>' : ''}
        ${letters.length > 1 ? `<h2 class="h2 sec">지난 글</h2><div style="margin-top:8px">${letters.slice(1).map(oldRow).join('')}</div>` : ''}
        <div style="margin-top:36px"><button class="btn-text" id="acct-leave">모임에서 나가기</button></div>
      </main>`;
    c.markSeen(g.gid, Math.max((last && last.at) || 0, ...replies.map(r => r.at)));
    if (last) box.querySelector('#thread').replaceChildren(memberThread(c, g.gid, last.pid, replies, () => navigateTo(window.location.hash)));
    box.querySelectorAll('.old').forEach(b => b.addEventListener('click', () => navigateTo(`#letter/${g.gid}/${b.dataset.pid}`)));
    box.querySelector('#acct-leave').addEventListener('click', async () => {
      if (!await ask({ title: `'${g.name}'에서 나갈까요?`, text: '이끄미에게 내 진행 상황이 더 보이지 않고, 내가 쓴 답장도 지워집니다. 적어 두신 글은 그대로 남습니다.', ok: '나가기' })) return;
      try { await c.leaveGroup(); toast('모임에서 나왔습니다'); } catch (e) { toast(c.authMessage(e)); }
      navigateTo('#group');
    });
  }
}

const oldRow = (l) => `<button class="old" data-pid="${esc(l.pid)}"><small>${whenText(l.at)}</small><span>${esc(l.text)}</span></button>`;

export function msgHtml(r, mine) {
  return `<div class="msg ${r.from === 'leader' ? 'is-leader' : ''}"><div class="msg-head"><b>${esc(mine ? '나' : r.from === 'leader' ? `${r.name} 이끄미` : r.name)}</b><span>${whenText(r.at)}</span></div>
    <p class="msg-text">${esc(r.text)}</p>${mine ? `<button class="msg-del" data-rid="${esc(r.rid)}">지우기</button>` : ''}</div>`;
}

/** 따르미가 보는 답장 칸 */
export function memberThread(c, gid, pid, replies, redraw) {
  const mine = replies.length;
  const t = el(`<div>
    ${replies.map(r => msgHtml(r, r.from === 'member')).join('')}
    <div class="reply-row" ${mine ? 'style="margin-top:28px"' : ''}>
      <label class="h2" for="reply">${mine ? '더 쓰기' : '답장 쓰기'}</label>
      <p class="tiny" style="margin-top:4px">이끄미만 볼 수 있어요</p>
      <textarea class="line-area" id="reply" rows="2" maxlength="1000">${esc(drafts.get(pid) || '')}</textarea>
      <button class="btn" id="send-reply">답장 보내기</button>
    </div></div>`);
  const ta = t.querySelector('#reply'), btn = t.querySelector('#send-reply');
  autoGrow(ta);
  ta.addEventListener('input', () => drafts.set(pid, ta.value));
  btn.addEventListener('click', async () => {
    if (!ta.value.trim()) { ta.focus(); return; }
    btn.disabled = true;
    try {
      await c.sendReply(gid, pid, ta.value);
      drafts.delete(pid);
      ta.blur();
      toast('답장을 보냈습니다');
      redraw();
    } catch (e) { toast(c.authMessage(e)); btn.disabled = false; }
  });
  t.querySelectorAll('.msg-del').forEach(b => b.addEventListener('click', async () => {
    if (!await ask({ title: '이 답장을 지울까요?', text: '이끄미에게도 더 보이지 않습니다.', ok: '지우기', danger: true })) return;
    try { await c.deleteReply(gid, pid, b.dataset.rid); redraw(); } catch (e) { toast(c.authMessage(e)); }
  }));
  return t;
}

// ------------------------------------------------------------
// 들어가기 · 만들기
// ------------------------------------------------------------
function renderNew({ navigateTo, replaceTo }, kind) {
  if (!isLinked()) { replaceTo('#account'); return null; }
  const s = el(`<div>${topRow({ title: kind === 'join' ? '모임에 들어가기' : '새 모임 만들기', left: 'back', right: helpButton('group') })}
    <main class="form"><h1 class="h1">${kind === 'join' ? '초대 코드를 넣어 주세요' : '모임 이름을 지어 주세요'}</h1>
    ${kind === 'join' && getGroupId() ? '<p class="sub" style="margin-top:8px">한 번에 한 모임에만 들어갈 수 있습니다. 다른 모임에 들어가면 지금 모임에서는 나오게 됩니다.</p>' : ''}<div id="slot"></div></main></div>`);
  s.querySelector('[data-act="back"]').addEventListener('click', () => (history.length > 1 ? history.back() : navigateTo('#group')));
  s.querySelector('#slot').replaceChildren(kind === 'join'
    ? joinForm(info => { toast('모임에 들어왔습니다'); replaceTo('#group/' + info.gid); })
    : makeForm(g => { toast('모임을 만들었습니다'); replaceTo('#group/' + g.gid); }));
  bindHelp(s);
  return s;
}
