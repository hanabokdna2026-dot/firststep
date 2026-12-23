/** 글 하나와 답장 (#letter/모임/글) */
import { el, esc, setTheme, topRow, ask, toast, helpButton, bindHelp, autoGrow } from '../ui.js';
import { isLinked } from '../sync-meta.js';
import { sentText } from '../group-ui.js';
import { msgHtml, memberThread } from './group.js';

export default async function renderLetter({ navigateTo, replaceTo, params }) {
  const [gid, pid] = params;
  if (!isLinked() || !gid || !pid) { replaceTo('#group'); return null; }
  setTheme('morning');
  const c = await import('../cloud.js');
  const user = await c.getUser();
  if (!user) { replaceTo('#group'); return null; }
  const letters = await c.getLetters(gid, 50);
  const letter = letters.find(l => l.pid === pid);
  if (!letter) { toast('지워진 글입니다'); replaceTo('#group'); return null; }
  const lead = (await c.getLedGroups()).some(g => g.gid === gid);
  const replies = await c.getReplies(gid, pid, lead);
  const redraw = () => navigateTo(window.location.hash);

  const s = el(`<div>
    <section style="background:var(--am);color:var(--ink);padding-bottom:28px">
      ${topRow({ title: sentText(letter.at), left: 'back', right: helpButton('letters') })}
      <p class="gr-letter" style="padding:0 28px;margin-top:20px">${esc(letter.text)}</p>
    </section>
    <main style="padding:22px 28px calc(40px + var(--sb))" id="talk"></main>
  </div>`);
  s.querySelector('[data-act="back"]').addEventListener('click', () => navigateTo('#group/' + gid));
  bindHelp(s);
  const talk = s.querySelector('#talk');
  if (!lead) { talk.replaceChildren(memberThread(c, gid, pid, replies, redraw)); return s; }

  // 이끄미 — 따르미마다 묶어서
  const byMember = new Map();
  replies.forEach(r => { if (!byMember.has(r.member)) byMember.set(r.member, []); byMember.get(r.member).push(r); });
  talk.innerHTML = `${byMember.size ? '' : '<p class="sub">아직 답장이 없습니다.</p>'}
    ${[...byMember].map(([uid, list]) => {
      const name = (list.find(r => r.from === 'member') || {}).name || '따르미';
      return `<article class="thread">${list.map(r => msgHtml(r, false)).join('')}
        <button class="btn-text open-answer" data-uid="${esc(uid)}" style="margin-top:6px">${esc(name)}님에게 답하기</button>
        <div class="reply-row" hidden><p class="tiny">${esc(name)}님만 볼 수 있어요</p><textarea class="line-area" rows="2" maxlength="1000" aria-label="${esc(name)}님에게 답하기"></textarea><button class="btn">보내기</button></div></article>`;
    }).join('')}
    <div style="margin-top:36px"><button class="btn-text" id="del-letter" style="color:#B3261E">이 글 지우기</button></div>`;
  talk.querySelectorAll('.open-answer').forEach(b => b.addEventListener('click', () => {
    const row = b.nextElementSibling, ta = row.querySelector('textarea'), send = row.querySelector('.btn');
    row.hidden = false;
    b.hidden = true;
    autoGrow(ta);
    ta.focus();
    send.addEventListener('click', async () => {
      if (!ta.value.trim()) { ta.focus(); return; }
      send.disabled = true;
      try { await c.sendReply(gid, pid, ta.value, b.dataset.uid); toast('보냈습니다'); redraw(); } catch (e) { toast(c.authMessage(e)); send.disabled = false; }
    });
  }));
  talk.querySelector('#del-letter').addEventListener('click', async () => {
    if (!await ask({ title: '이 글을 지울까요?', text: '따르미들에게도 보이지 않고, 달린 답장도 함께 지워집니다.', ok: '지우기', danger: true })) return;
    try { await c.deleteLetter(gid, pid); toast('글을 지웠습니다'); navigateTo('#group/' + gid); } catch (e) { toast(c.authMessage(e)); }
  });
  return s;
}
