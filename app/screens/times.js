/** 만날 시간과 알림 — 처음 준비의 마지막 (#times) · 설정에서 들어오면 (#times/settings) */
import Storage from '../storage.js';
import { el, setTheme, topRow, toast, ask, helpButton, bindHelp } from '../ui.js';
import { getTodayISO, formatKoreanTime } from '../time.js';
import { isLinked } from '../sync-meta.js';
import { markFresh } from '../catch-up.js';

export default function renderTimes({ navigateTo, params }) {
  setTheme('paper');
  const inSettings = params[0] === 'settings';
  const times = { ...Storage.getNotifyTimes() };
  const s = el(`<div>
    ${topRow({ title: '만날 시간', left: 'back', right: helpButton('push') })}
    <main class="form">
      <h1 class="h1">언제 말씀을 읽으시겠어요?</h1>
      <p class="sub" style="margin-top:6px">시간을 누르면 바꿀 수 있어요.</p>
      <div class="bands">
        ${[['morning', '아침', 'm'], ['midday', '낮', 'd'], ['evening', '저녁', 'e']].map(([k, label, b]) => `
          <label class="band band-${b}"><i aria-hidden="true"></i><b>${label}</b><input type="time" id="input-${k}" value="${times[k]}" aria-label="${label} 시간"><span id="show-${k}">${formatKoreanTime(times[k])}</span></label>`).join('')}
      </div>
      <button class="swrow" id="push" role="switch" aria-checked="${Storage.isPushEnabled()}" style="margin-top:10px">이 시간에 알림 받기<span class="sw"></span></button>
      <p class="tiny" id="push-note">아이폰은 홈 화면에 추가한 앱에서만 알림이 옵니다.</p>
      <div class="form-push"><button class="btn" id="btn-start">${inSettings ? '저장하기' : '시작하기'}</button></div>
    </main>
  </div>`);
  s.querySelector('[data-act="back"]').addEventListener('click', () => {
    if (inSettings) navigateTo('#settings');
    else navigateTo(isLinked() ? '#role' : '#welcome');
  });
  for (const k of ['morning', 'midday', 'evening']) {
    const input = s.querySelector(`#input-${k}`);
    input.addEventListener('change', () => {
      if (!input.value) { input.value = times[k]; return; }
      times[k] = input.value;
      s.querySelector(`#show-${k}`).textContent = formatKoreanTime(input.value);
    });
    input.addEventListener('click', () => { try { if (input.showPicker) input.showPicker(); } catch (e) { /* 휴대폰은 알아서 열림 */ } });
  }

  const sw = s.querySelector('#push');
  sw.addEventListener('click', async () => {
    if (sw.disabled) return;
    Storage.setNotifyTimes(times);
    sw.disabled = true;
    try {
      const push = await import('../push-notifications.js');
      const on = sw.getAttribute('aria-checked') === 'true';
      const r = on ? await push.disablePushNotifications() : await push.enablePushNotifications();
      sw.setAttribute('aria-checked', String(Storage.isPushEnabled()));
      // 로그인한 사람이면 이끄미의 글 알림도 이 휴대폰으로 오게 함
      if (r.success && isLinked()) import('../cloud.js').then(c => c.syncNow({ reason: 'push' })).catch(() => {});
      if (r.success) toast(r.message);
      else await ask({ title: '알림을 켜지 못했습니다', text: r.message, ok: '알겠습니다', cancel: '닫기' });
    } catch (e) {
      toast('인터넷 연결을 확인하고 다시 눌러 주세요');
    }
    sw.disabled = false;
  });

  s.querySelector('#btn-start').addEventListener('click', () => {
    Storage.setNotifyTimes(times);
    if (Storage.isPushEnabled()) import('../push-notifications.js').then(p => p.updateMeetingTimes()).catch(() => {});
    if (inSettings) { toast('저장했습니다'); navigateTo('#settings'); return; }
    Storage.setOnboardingDone();
    markFresh();   // 처음부터 새 앱으로 시작한 분
    if (!Storage.getLastAdvanceDate()) Storage.setLastAdvanceDate(getTodayISO());
    navigateTo('#home');
  });
  bindHelp(s);
  return s;
}
