/**
 * 머물기 — 종이 울리면 말없이 앉아 있다가, 다시 종이 울리면 마침
 *
 * 시작하기 전에 30초씩 늘리거나 줄일 수 있음. 자연의 소리는 오른쪽 위에서 켜고 끔.
 * 휴대폰 화면이 꺼지지 않게 하고, 잠깐 나갔다 와도 시계는 그대로 감.
 */

import Storage from '../storage.js';
import { el, icon, setTheme, topRow, bindHelp, helpButton } from '../ui.js';

const MIN = 30, MAX = 600, STEP = 30;
const morningDefault = (l) => (l >= 9 ? 180 : l >= 7 ? 120 : 60);
const shortDefault = (l) => (l >= 9 ? 120 : l >= 7 ? 90 : 60);
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const spoken = (s) => (s < 60 ? `${s}초` : s % 60 ? `${Math.floor(s / 60)}분 ${s % 60}초` : `${s / 60}분`);

let bell = null, nature = null;
function sounds() {
  if (!bell) { bell = new Audio('assets/sounds/bell-medium.mp3'); bell.preload = 'auto'; }
  if (!nature) { nature = new Audio('assets/sounds/nature.mp3'); nature.loop = true; nature.volume = 0.3; nature.preload = 'none'; }
}
// 누른 그 자리에서 소리를 한 번 깨워 두어야 나중에 스스로 울릴 수 있음 (아이폰)
function wake(a) {
  a.muted = true;
  const p = a.play();
  if (p && p.then) p.then(() => { a.pause(); a.currentTime = 0; a.muted = false; }).catch(() => { a.muted = false; });
}
function ring() {
  try { bell.muted = false; bell.currentTime = 0; const p = bell.play(); if (p) p.catch(() => {}); } catch (e) { /* 소리 없이 진행 */ }
}
function natureOn() {
  if (!Storage.isNatureSoundOn()) return;
  try { nature.muted = false; nature.volume = 0.3; const p = nature.play(); if (p) p.catch(() => {}); } catch (e) { /* 무시 */ }
}
function natureOff() {
  if (nature) { try { nature.pause(); nature.currentTime = 0; } catch (e) { /* 무시 */ } }
}

export default function renderStill(c) {
  setTheme(c.type);
  sounds();
  let total = c.type === 'morning' ? morningDefault(c.lessonId) : shortDefault(c.lessonId);
  let state = 'ready';            // ready → count(3·2·1) → sit → over
  let startedAt = 0, timer = null, natureTimer = null, wakeLock = null;

  const s = el(`<div class="still" data-t="${c.type}" data-s="ready">
    ${topRow({ title: '머물기', left: 'close', leftLabel: '오늘 화면으로', right: `${helpButton('still')}<button class="ib" id="sound"></button>` })}
    <main class="still-main">
      <div class="still-disc"><div class="still-fill"></div><p class="still-time" role="timer"></p></div>
      <div class="still-adjust"><button id="minus" aria-label="30초 줄이기">−</button><span>30초씩</span><button id="plus" aria-label="30초 늘리기">+</button></div>
      <h1 class="still-say"></h1>
      <p class="still-hint" aria-live="polite"></p>
    </main>
    <footer class="still-foot"><button class="btn" id="main"></button><button class="btn-plain" id="skip" style="margin-top:4px">건너뛰기</button></footer>
  </div>`);
  const $ = (q) => s.querySelector(q);

  function paintSound() {
    const on = Storage.isNatureSoundOn();
    $('#sound').innerHTML = icon(on ? 'sound' : 'mute');
    $('#sound').setAttribute('aria-label', on ? '자연의 소리 끄기' : '자연의 소리 켜기');
  }
  function paint() {
    s.dataset.s = state;
    const ready = state === 'ready';
    $('.still-adjust').style.visibility = ready ? '' : 'hidden';
    $('#skip').style.visibility = ready ? '' : 'hidden';
    $('#minus').disabled = total <= MIN;
    $('#plus').disabled = total >= MAX;
    if (ready) {
      $('.still-time').textContent = mmss(total);
      $('.still-say').innerHTML = `말없이 ${spoken(total)},<br>주님 앞에 앉아 보세요`;
      $('.still-hint').textContent = '시작할 때와 마칠 때 종이 울려요';
      $('#main').textContent = '시작하기';
      $('#main').className = 'btn';
    } else if (state === 'over') {
      $('.still-hint').textContent = '종이 울렸습니다. 더 앉아 계셔도 됩니다.';
      $('#main').textContent = '다음';
      $('#main').className = 'btn';
    } else {
      $('.still-hint').textContent = state === 'count' ? '숨을 천천히 고르세요' : '종이 울리면 끝나요';
      $('#main').textContent = '먼저 마치기';
      $('#main').className = 'btn btn-line';
    }
  }

  function begin() {
    state = 'count';
    wake(bell);
    if (Storage.isNatureSoundOn()) wake(nature);
    let n = 3;
    $('.still-time').textContent = n;
    paint();
    timer = setInterval(() => {
      n -= 1;
      if (n > 0) { $('.still-time').textContent = n; return; }
      clearInterval(timer);
      state = 'sit';
      startedAt = Date.now();
      ring();
      natureTimer = setTimeout(natureOn, 5000);
      lock();
      paint();
      tick();
      timer = setInterval(tick, 250);
    }, 1000);
  }
  function tick() {
    if (state !== 'sit' && state !== 'over') return;
    const gone = Math.floor((Date.now() - startedAt) / 1000);
    if (gone >= total && state === 'sit') {
      state = 'over';
      clearTimeout(natureTimer);
      natureOff();
      ring();
      paint();
    }
    $('.still-time').textContent = state === 'over' ? `+${mmss(gone - total)}` : mmss(total - gone);
    $('.still-fill').style.transform = `translateY(${100 - Math.min(100, ((gone + 1) / total) * 100)}%)`;
  }
  async function lock() {
    try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { /* 없어도 진행 */ }
  }
  const onVisible = () => { if (document.visibilityState === 'visible') { tick(); if (state === 'sit') lock(); } };
  document.addEventListener('visibilitychange', onVisible);
  window.registerScreenCleanup(() => {
    clearInterval(timer);
    clearTimeout(natureTimer);
    natureOff();
    if (wakeLock) { try { wakeLock.release(); } catch (e) { /* 무시 */ } }
    document.removeEventListener('visibilitychange', onVisible);
  });

  $('[data-act="close"]').addEventListener('click', c.close);
  $('#minus').addEventListener('click', () => { total = Math.max(MIN, total - STEP); paint(); });
  $('#plus').addEventListener('click', () => { total = Math.min(MAX, total + STEP); paint(); });
  $('#main').addEventListener('click', () => (state === 'ready' ? begin() : c.next()));
  $('#skip').addEventListener('click', c.next);
  $('#sound').addEventListener('click', () => {
    Storage.setNatureSoundOn(!Storage.isNatureSoundOn());
    paintSound();
    if (state === 'sit') { if (Storage.isNatureSoundOn()) natureOn(); else natureOff(); }
  });
  bindHelp(s);
  paintSound();
  paint();
  return s;
}
