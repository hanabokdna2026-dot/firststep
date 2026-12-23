/**
 * 계정과 모임
 *   #account/start — 첫 화면에서 (가입이 먼저 보임). 이미 하던 계정이면 오늘로, 처음이면 함께하기로.
 *   #account       — 설정이나 모임에서
 */
import Storage from '../storage.js';
import { el, esc, icon, setTheme, topRow, openSheet, ask, toast, helpButton, bindHelp } from '../ui.js';
import { isLinked } from '../sync-meta.js';

const PRIVACY = `<p>모으는 것: 이메일, 앱에서 쓰는 이름, 진행 기록(지금 몇 과 몇째 날인지, 마친 때, 만날 시간), 알림을 켜면 이 휴대폰의 알림 주소</p>
  <p>쓰는 곳: 계정 확인, 여러 기기에서 이어 보기, 모임의 이끄미에게 진행 상황 보여 주기(모임에 들어갈 때 따로 여쭙니다)</p>
  <p>보관하는 동안: 탈퇴하실 때까지. 계정을 삭제하면 바로 지웁니다.</p>
  <p>글은 Google Firebase 서버에 저장됩니다. 동의하지 않으셔도 로그인 없이 이 휴대폰에서 쓰실 수 있습니다.</p>`;
const SENSITIVE = `<p>모으는 것: 담은 말씀, 질문에 적은 글, 기도, 모임 이끄미에게 쓴 답장처럼 신앙이 드러나는 글</p>
  <p>쓰는 곳: 본인이 여러 기기에서 이어 보기. 답장은 이끄미에게 전하기</p>
  <p>보이는 사람: 담은 말씀과 적은 글과 기도는 본인만 봅니다. 답장은 본인과 이끄미만 봅니다.</p>
  <p>보관하는 동안: 탈퇴하실 때까지. 계정을 삭제하면 바로 지웁니다. 동의하지 않으셔도 로그인 없이 이 휴대폰에서 쓰실 수 있습니다.</p>`;

export default function renderAccount({ navigateTo, params }) {
  setTheme('paper');
  const first = params[0] === 'start';
  const s = el(`<div>
    ${topRow({ title: first ? '시작하기' : '계정과 모임', left: 'back', right: helpButton('login') })}
    <main class="form" id="acct-body"></main>
  </div>`);
  const body = s.querySelector('#acct-body');
  s.querySelector('[data-act="back"]').addEventListener('click', () => navigateTo(first ? '#welcome' : '#settings'));
  bindHelp(s);

  let cloud = null, unsub = null;
  const load = async () => (cloud = cloud || await import('../cloud.js'));
  window.registerScreenCleanup(() => { if (unsub) unsub(); });

  // ---------- 가입 · 로그인 ----------
  function drawForm(signup) {
    s.querySelector('.top-title').textContent = signup ? '처음 가입하기' : '로그인';
    body.innerHTML = `
      <h1 class="h1">${signup ? '적은 글을 안전하게<br>보관할 계정을 만듭니다' : '쓰시던 이메일로<br>로그인해 주세요'}</h1>
      <form id="acct-form" novalidate>
        ${signup ? `<label class="fld" for="acct-name">이름</label><input class="line-input" id="acct-name" maxlength="20" autocomplete="name" value="${esc(Storage.getUserName())}" placeholder="모임에서 보이는 이름">` : ''}
        <label class="fld" for="acct-email">이메일</label>
        <input class="line-input" id="acct-email" type="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" placeholder="name@example.com">
        <label class="fld" for="acct-pw">비밀번호</label>
        <div class="pw"><input class="line-input" id="acct-pw" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}"><button type="button" id="pw-show">보기</button></div>
        ${signup ? `<p class="tiny" style="margin-top:8px">여섯 자 이상으로 정해 주세요.</p>
          <div style="margin-top:20px;border-top:1px solid var(--line);padding-top:8px">
            <label class="chk"><input type="checkbox" id="c-privacy"><i>${icon('check', 14)}</i><span>개인정보 수집과 이용에 동의합니다 (필수)</span></label>
            <details class="more"><summary>자세히 보기</summary>${PRIVACY}</details>
            <label class="chk"><input type="checkbox" id="c-sensitive"><i>${icon('check', 14)}</i><span>기도와 묵상 글을 저장하는 데 따로 동의합니다 (필수)</span></label>
            <details class="more"><summary>자세히 보기</summary>${SENSITIVE}</details>
          </div>` : ''}
        <p class="err" id="acct-error" role="alert"></p>
        <button class="btn" type="submit" id="acct-submit">${signup ? '가입하기' : '로그인'}</button>
        <button class="btn-plain" type="button" id="acct-swap" style="margin-top:6px">${signup ? '이미 계정이 있어요' : '처음이에요, 가입할게요'}</button>
        ${signup ? '' : '<button class="btn-text btn-wide" type="button" id="acct-forgot">비밀번호를 잊었어요</button>'}
      </form>`;
    const $ = (q) => body.querySelector(q);
    const err = (m, good = false) => { $('#acct-error').textContent = m; $('#acct-error').classList.toggle('is-ok', good); };
    $('#pw-show').addEventListener('click', () => {
      const show = $('#acct-pw').type === 'password';
      $('#acct-pw').type = show ? 'text' : 'password';
      $('#pw-show').textContent = show ? '숨기기' : '보기';
    });
    $('#acct-swap').addEventListener('click', () => { const v = $('#acct-email').value; drawForm(!signup); body.querySelector('#acct-email').value = v; window.scrollTo(0, 0); });
    $('#acct-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = $('#acct-email').value.trim(), pw = $('#acct-pw').value;
      const name = signup ? $('#acct-name').value.trim() : '';
      if (signup && !name) return err('이름을 적어 주세요.');
      if (!email) return err('이메일을 적어 주세요.');
      if (!pw) return err('비밀번호를 적어 주세요.');
      const consent = signup && { privacy: $('#c-privacy').checked, sensitive: $('#c-sensitive').checked };
      if (signup && pw.length < 6) return err('비밀번호는 여섯 자 이상으로 정해 주세요.');
      if (signup && !(consent.privacy && consent.sensitive)) return err('두 가지 모두 동의해 주셔야 가입할 수 있습니다.');
      const btn = $('#acct-submit');
      btn.disabled = true;
      btn.textContent = signup ? '가입하는 중' : '로그인하는 중';
      err('');
      try {
        const c = await load();
        if (signup) { Storage.setUserName(name); await c.signUp(email, pw, consent); } else await c.signIn(email, pw);
        if (!Storage.isOnboardingDone()) navigateTo('#role');
        else if (first) { try { await (await import('../catch-up.js')).catchUpMissedDays(); } catch (x) { /* 다음에 */ } navigateTo('#home'); }
        else drawIn();
      } catch (x) {
        err(cloud ? cloud.authMessage(x) : '인터넷 연결을 확인해 주세요.');
        btn.disabled = false;
        btn.textContent = signup ? '가입하기' : '로그인';
      }
    });
    const forgot = $('#acct-forgot');
    if (forgot) forgot.addEventListener('click', async () => {
      const email = $('#acct-email').value.trim();
      if (!email) return err('위에 이메일을 먼저 적어 주세요.');
      forgot.disabled = true;
      try {
        await (await load()).resetPassword(email);
        err('가입하신 이메일이면 새 비밀번호를 정하는 메일이 갑니다. 보이지 않으면 스팸함도 열어 보세요.', true);
      } catch (x) { err(cloud ? cloud.authMessage(x) : '인터넷 연결을 확인해 주세요.'); }
      forgot.disabled = false;
    });
  }

  // ---------- 로그인한 뒤 ----------
  async function drawIn() {
    const c = await load();
    const st = c.getState();
    if (!st.user) { drawForm(false); return; }
    s.querySelector('.top-title').textContent = '계정과 모임';
    body.innerHTML = `
      <p class="tiny">로그인한 이메일</p>
      <p class="h1 acct-email" style="font-size:21px;overflow-wrap:anywhere">${esc(st.user.email || '')}</p>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:6px"><p class="sub" id="acct-sync"></p><button class="btn-text" id="acct-sync-now" style="flex:none">지금 저장</button></div>
      <h2 class="h2 sec">모임</h2>
      <div class="rows" id="acct-groups"><p class="sub" style="padding:14px 0">불러오는 중</p></div>
      <div class="form-push" style="padding-top:40px">
        <button class="btn-text" id="acct-logout">로그아웃</button><br>
        <button class="btn-text" id="acct-delete" style="color:#B3261E">계정 삭제</button>
      </div>`;
    const $ = (q) => body.querySelector(q);
    const paintSync = (x) => {
      if (!$('#acct-sync')) return;
      $('#acct-sync').textContent = x.phase === 'syncing' ? '저장하는 중' : x.phase === 'offline' ? '인터넷에 연결되면 저장합니다'
        : x.phase === 'error' ? '저장하지 못했습니다. 잠시 뒤에 다시 해 보겠습니다.' : x.pending ? '곧 저장합니다' : x.lastSync ? '적은 글이 모두 저장되어 있습니다' : '';
    };
    paintSync(st);
    if (unsub) unsub();
    unsub = c.subscribe(x => { paintSync(x); if (!x.user && body.querySelector('#acct-logout')) drawForm(false); });
    $('#acct-sync-now').addEventListener('click', () => c.syncNow({ reason: 'manual' }));
    $('#acct-logout').addEventListener('click', async () => {
      if (!await ask({ title: '로그아웃할까요?', text: '이 휴대폰에 있는 글은 그대로 남고, 계정에도 저장되어 있습니다.', ok: '로그아웃' })) return;
      try { await c.signOut(); } catch (e) { /* 무시 */ }
      drawForm(false);
    });
    $('#acct-delete').addEventListener('click', () => openDelete(c));
    paintGroups(c);
    c.syncNow({ reason: 'account', throttle: 15000 });
  }

  async function paintGroups(c) {
    const box = body.querySelector('#acct-groups');
    let mine = null, led = [];
    try { [mine, led] = await Promise.all([c.getMyGroup(), c.getLedGroups()]); } catch (e) { /* 아래에서 안내 */ }
    if (!body.contains(box)) return;
    const row = (g, who) => `<button class="row" data-gid="${esc(g.gid)}"><span>${esc(g.name)}</span><span><em>${who}</em>${icon('next', 20)}</span></button>`;
    box.innerHTML = `${mine ? row(mine, `${esc(mine.leaderName || '')} 이끄미`) : ''}${led.map(g => row(g, '내가 이끄는 모임')).join('')}
      ${mine ? '' : `<button class="row" data-new="join"><span>초대 코드로 들어가기</span><span>${icon('next', 20)}</span></button>`}
      <button class="row" data-new="make"><span>새 모임 만들기</span><span>${icon('next', 20)}</span></button>`;
    box.querySelectorAll('[data-gid]').forEach(b => b.addEventListener('click', () => navigateTo('#group/' + b.dataset.gid)));
    box.querySelectorAll('[data-new]').forEach(b => b.addEventListener('click', () => navigateTo('#group/' + b.dataset.new)));
  }

  function openDelete(c) {
    const sh = openSheet(`<h2 class="sheet-title">계정을 삭제할까요?</h2>
      <p class="sheet-text">계정에 저장된 글과 모임 정보가 모두 지워지고 되돌릴 수 없습니다. 내가 이끄는 모임도 함께 없어집니다. 이 휴대폰에 있는 글은 그대로 남습니다.</p>
      <label class="fld" for="del-pw" style="margin:20px 4px 0">비밀번호를 한 번 더 적어 주세요</label>
      <input class="line-input" id="del-pw" type="password" autocomplete="current-password">
      <p class="err" id="sheet-err" role="alert"></p>
      <button class="btn btn-danger" id="sheet-ok" style="margin-top:6px">계정 삭제</button>
      <button class="btn-text btn-wide" data-close>그만두기</button>`, { label: '계정 삭제' });
    sh.$('#sheet-ok').addEventListener('click', async () => {
      const pw = sh.$('#del-pw').value;
      if (!pw) { sh.$('#sheet-err').textContent = '비밀번호를 적어 주세요.'; return; }
      sh.$('#sheet-ok').disabled = true;
      try {
        await c.deleteAccount(pw);
        sh.close();
        drawForm(false);
        toast('계정을 삭제했습니다');
      } catch (e) {
        sh.$('#sheet-err').textContent = c.authMessage(e);
        sh.$('#sheet-ok').disabled = false;
      }
    });
  }

  if (isLinked()) {
    body.innerHTML = '<p class="sub">계정을 확인하는 중</p>';
    load().then(c => c.start()).then(drawIn).catch(() => {
      body.innerHTML = '<p class="sub">인터넷에 연결되면 계정 정보를 보여 드립니다. 적은 글은 이 휴대폰에 그대로 있습니다.</p>';
    });
  } else drawForm(first);
  return s;
}
