/** 설정 */
import Storage from '../storage.js';
import { el, esc, icon, phase, setTheme, topRow, openSheet, openTypeSheet, ask, toast } from '../ui.js';
import { isLinked } from '../sync-meta.js';
import { getLesson, getActiveDayIndices } from '../content.js';
import { formatKoreanShortTime } from '../time.js';

const PACES = [
  ['one', '여섯 날에 한 과', '날마다 하루치씩 천천히 읽습니다'],
  ['two', '한 주에 두 과', '한 과에서 세 날만 골라 읽습니다'],
  ['three', '한 주에 세 과', '한 과에서 두 날만 골라 읽습니다'],
];

export default function renderSettings({ navigateTo }) {
  setTheme('paper');
  const t = Storage.getNotifyTimes();
  const row = (id, label, value) => `<button class="row" id="${id}"><span>${label}</span><span><em>${esc(value)}</em>${icon('next', 20)}</span></button>`;
  const s = el(`<div>
    ${topRow({ title: '설정', left: 'back' })}
    <main class="page" style="padding-top:8px;padding-bottom:calc(32px + var(--sb))">
      <button class="helpcard" id="go-help">${phase(1, 40, 'ph-sky')}<span><b>사용법</b><small>그림으로 하나씩 알려 드려요</small></span>${icon('next', 20)}</button>
      <div class="rows">
        ${row('set-name', '이름', Storage.getUserName() || '정하지 않음')}
        ${row('set-times', '만날 시간과 알림', Storage.isPushEnabled() ? '알림 켜짐' : `${formatKoreanShortTime(t.morning)}부터`)}
        ${row('set-type', '글자와 번역', Storage.getTranslation() === 'gaeyeok' ? '개역개정' : '새번역')}
        ${row('set-pace', '속도', PACES.find(p => p[0] === Storage.getWeekPace())[1])}
        <button class="row" id="set-sound" role="switch" aria-checked="${Storage.isNatureSoundOn()}"><span>머물 때 자연의 소리</span><span class="sw"></span></button>
        ${row('btn-account', '계정과 모임', isLinked() ? '로그인되어 있음' : '로그인하지 않음')}
      </div>
      <button class="btn-text" id="btn-reset" style="margin-top:22px">처음부터 다시 시작</button>
      <p class="tiny">이 휴대폰에 적어 둔 글이 모두 지워집니다.</p>
      <p class="credit">하나님나라복음 DNA 네트워크</p>
    </main>
  </div>`);
  const $ = (q) => s.querySelector(q);
  const redraw = () => { if (window.location.hash === '#settings') navigateTo('#settings'); };
  $('[data-act="back"]').addEventListener('click', () => navigateTo('#home'));
  $('#go-help').addEventListener('click', () => navigateTo('#help'));
  $('#set-times').addEventListener('click', () => navigateTo('#times/settings'));
  $('#btn-account').addEventListener('click', () => navigateTo('#account'));
  $('#set-type').addEventListener('click', () => openTypeSheet().onClose(redraw));
  $('#set-sound').addEventListener('click', (e) => {
    Storage.setNatureSoundOn(!Storage.isNatureSoundOn());
    e.currentTarget.setAttribute('aria-checked', String(Storage.isNatureSoundOn()));
  });

  $('#set-name').addEventListener('click', () => {
    const sheet = openSheet(`<h2 class="sheet-title">이름</h2><p class="sheet-text">모임에서 이 이름으로 보이고, 책 표지에도 들어갑니다.</p>
      <input class="line-input" id="input-name" maxlength="20" autocomplete="off" aria-label="이름" value="${esc(Storage.getUserName())}" placeholder="이름이나 부르는 말" style="margin-top:16px">
      <button class="btn" id="save-name">저장하기</button>`, { label: '이름' });
    const input = sheet.$('#input-name');
    input.focus();
    const save = () => { Storage.setUserName(input.value.trim()); sheet.close(); toast('저장했습니다'); redraw(); };
    sheet.$('#save-name').addEventListener('click', save);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
  });

  $('#set-pace').addEventListener('click', () => {
    let pace = Storage.getWeekPace();
    const sheet = openSheet(`<h2 class="sheet-title">속도</h2>
      <div class="opts" role="radiogroup" aria-label="속도" style="margin-top:0">${PACES.map(([id, a, b]) => `<button class="opt" role="radio" data-pace="${id}" aria-checked="${id === pace}" style="padding:16px 4px"><i aria-hidden="true"></i><span><b>${a}</b><small>${b}</small></span></button>`).join('')}</div>
      <p class="tiny" style="margin:14px 4px 0">5과와 6과는 주기도를 한 대목씩 배우는 과라서, 어느 속도로 가도 여섯 날을 다 읽습니다.</p>
      <button class="btn" id="save-pace">이 속도로 걷기</button>`, { label: '속도' });
    sheet.node.querySelectorAll('[data-pace]').forEach(b => b.addEventListener('click', () => {
      pace = b.dataset.pace;
      sheet.node.querySelectorAll('[data-pace]').forEach(x => x.setAttribute('aria-checked', String(x === b)));
    }));
    sheet.$('#save-pace').addEventListener('click', async () => {
      Storage.setDefaultPace(pace);
      Storage.setWeekPace(pace);
      // 오늘이 그 속도에서 건너뛰는 날이면 가장 가까운 다음 날로
      const lesson = await getLesson(Storage.getCurrentLesson());
      const days = getActiveDayIndices(lesson, pace);
      const now = Storage.getCurrentDay();
      if (!days.includes(now)) Storage.setCurrentDay(days.find(d => d > now) || days[days.length - 1]);
      sheet.close();
      toast('속도를 바꾸었습니다');
      redraw();
    });
  });

  $('#btn-reset').addEventListener('click', async () => {
    const linked = isLinked();
    const yes = await ask({
      title: '처음부터 다시 시작할까요?',
      text: linked ? '이 휴대폰에 있는 글이 모두 지워지고 로그아웃됩니다. 계정에 저장된 글은 남아 있습니다.'
        : '이 휴대폰에 적어 둔 글이 모두 지워지고 되돌릴 수 없습니다. 남겨 두고 싶으시면 기록에서 책으로 먼저 받아 두세요.',
      ok: '모두 지우고 다시 시작', danger: true,
    });
    if (!yes) return;
    if (linked) {
      // 지운 것이 계정으로 올라가지 않게 먼저 로그아웃
      try { await (await import('../cloud.js')).signOut(); } catch (e) { /* 인터넷이 없어도 진행 */ }
      (await import('../sync-meta.js')).clearMeta();
    }
    if (Storage.isPushEnabled()) { try { await (await import('../push-notifications.js')).disablePushNotifications(); } catch (e) { /* 무시 */ } }
    Storage.clearAll();
    navigateTo('#welcome');
  });
  return s;
}
