import Storage from '../storage.js';
import { el, setTheme } from '../ui.js';

export default function renderWelcome({ navigateTo, replaceTo }) {
  if (Storage.isOnboardingDone()) { replaceTo('#home'); return null; }
  setTheme('morning');
  const s = el(`<div class="start">
    <div class="start-sun" aria-hidden="true"></div>
    <main class="start-main">
      <h1>풍성한<br>첫걸음</h1>
      <p>아침과 낮과 저녁,<br>하루 세 번 말씀 앞에 앉습니다.</p>
    </main>
    <section class="start-foot">
      <button class="btn" id="btn-login-start">로그인하고 시작하기</button>
      <button class="btn-plain" id="btn-start" style="margin-top:6px">로그인 없이 시작하기</button>
      <p class="sub">로그인하면 휴대폰을 바꿔도 적은 글이 남고,<br>모임에 들어갈 수도 있어요.</p>
    </section>
  </div>`);
  s.querySelector('#btn-login-start').addEventListener('click', () => navigateTo('#account/start'));
  s.querySelector('#btn-start').addEventListener('click', () => navigateTo('#times'));
  return s;
}
