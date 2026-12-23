/**
 * 사용법 — 앱 어디서나 '?'를 누르면 열림
 *
 * 첫 쪽은 그림으로 고르는 차례, 항목을 누르면 그 화면을 작게 그린 그림이 나옴.
 * 그림에 붙은 노란 번호와 아래 설명의 번호가 같음.
 * 어떤 그림은 직접 눌러 볼 수 있음 (말씀 담기, 글자 크기).
 */
import Storage from './storage.js';
import { el, esc, icon, phase, typeControls, bindTypeControls } from './ui.js';
import { getDay, morningVerses } from './content.js';

const mk = (n) => `<b class="mk" aria-hidden="true">${n}</b>`;
const lines = (...w) => w.map(x => `<i class="ln" style="width:${x}%"></i>`).join('');
const mini = (html, cls = '') => `<div class="mini ${cls}" aria-hidden="true">${html}</div>`;
const miniTop = (title, right = '') => `<div class="mini-top"><span>${icon('close', 15)}</span>${title.startsWith('<') ? title : `<em>${title}</em>`}<span>${right}</span></div>`;
const miniTr = (mark = '') => `<div class="mini-tr"><b>새번역</b><i>개역개정</i>${mark}</div>`;

// ------------------------------------------------------------
// 항목들
// ------------------------------------------------------------
const TOPICS = [
  {
    id: 'keep', name: '말씀 담기',
    tile: `<div class="t-lines">${lines(92, 70)}<i class="ln on" style="width:88%"></i><i class="ln on" style="width:56%"></i>${lines(84, 40)}</div>`,
    picture: () => '<p class="try">여기서 한번 눌러 보세요</p><div class="demo-verses verses" id="demo-verses"></div><p class="tiny demo-say" id="demo-say" aria-live="polite">마음에 남는 절을 눌러 보세요.</p>',
    steps: ['아침 말씀을 읽다가 마음에 남는 절을 누릅니다. 노랗게 담깁니다.', '한 번 더 누르면 풀립니다. 다른 절을 누르면 그 절로 바뀝니다.', '담은 말씀은 낮에 다시 나오고 \'기록\'에도 남습니다.'],
    notes: [['담지 않은 날에는', '그날의 중심 구절을 낮에 보여 드립니다.']],
  },
  {
    id: 'type', name: '번역과 글자 크기',
    tile: '<div class="t-ga"><span style="font-size:20px">가</span><span style="font-size:31px">가</span><span style="font-size:46px">가</span></div>',
    picture: () => `${mini(`${miniTop(miniTr(mk(1)), `<b class="ga">가${mk(2)}</b>`)}<div class="mini-body">${lines(90, 76, 84)}</div>`, 'is-short')}
      <div class="live">${typeControls()}<p class="v-t" style="margin-top:20px" id="live-sample"></p></div>`,
    steps: ['읽는 화면 맨 위에서 새번역이나 개역개정을 누르면 바로 바뀝니다. 읽던 자리는 그대로입니다.', '글자가 작으면 오른쪽 위에 있는 \'가\'를 눌러 크기를 고릅니다.'],
    notes: [['지금 바꿔 보기', '위 그림에서 번역과 글자 크기를 바꾸시면 앱에 바로 적용됩니다.'], ['한 번 정해 두면', '다음 날에도 그대로 나옵니다.']],
  },
  {
    id: 'still', name: '머물기',
    tile: '<div class="t-disc"><i></i><span>1:00</span></div>', sky: 'am',
    picture: () => mini(`${miniTop('머물기', `<b class="ga">${icon('sound', 16)}${mk(3)}</b>`)}<div class="mini-still"><div class="t-disc big"><i></i><span>1:00</span></div>
      <div class="pm"><u>−</u><em>30초씩</em><u>+</u>${mk(1)}</div><div class="mini-btn">시작하기${mk(2)}</div></div>`, 'is-am'),
    steps: ['시작하기 전에 시간을 30초씩 늘리거나 줄일 수 있습니다.', '\'시작하기\'를 누르면 종이 울립니다. 말없이 주님 앞에 앉아 계시면 됩니다.', '스피커를 누르면 자연의 소리를 켜고 끕니다.'],
    notes: [['마칠 때', '종이 한 번 더 울립니다. 더 앉아 계셔도 되고, 바쁜 날은 건너뛰셔도 됩니다.'], ['머무는 시간은', '6과까지 1분이고, 뒤로 가면서 조금씩 길어집니다.']],
  },
  {
    id: 'pray', name: '기도 적기',
    tile: '<div class="t-pray"><span>주님,</span><i></i></div>',
    picture: () => mini(`${miniTop('기도')}<div class="mini-body"><strong>하나님께 드리는 기도</strong><div class="mini-pray"><span>주님, 오늘도 함께해 주세요.</span>${mk(1)}</div>
      <div class="mini-link"><span>어떻게 기도할지 모르겠어요</span>${mk(2)}</div><div class="mini-btn">저장하고 마치기${mk(3)}</div></div>`),
    steps: ['한 줄이면 됩니다. 적지 않고 마음으로만 기도하셔도 됩니다.', '말이 나오지 않으면 여기를 누르세요. 기도 예문이 나옵니다. 그대로 쓰거나 고쳐 쓰시면 됩니다.', '마치면 그날의 동그라미가 차오릅니다.'],
    notes: [['누가 보나요', '담은 말씀과 적은 글과 기도는 나만 봅니다. 모임의 이끄미에게도 보이지 않습니다.'], ['5과와 6과 아침에는', '주기도를 한 대목씩 배우며 기도합니다.']],
  },
  {
    id: 'evening', name: '저녁 요한복음', dark: true,
    tile: '<div class="t-moon"><i></i></div>', sky: 'night',
    picture: () => mini(`${miniTop(miniTr(), '<b class="ga">가</b>')}<div class="mini-body"><strong>요한복음 1장</strong>${lines(92, 80, 88, 60)}<div class="mini-amt"><em class="on">3분</em><em>5분</em><em>7분</em><em>10분</em>${mk(1)}</div><div class="mini-btn">여기까지 읽었어요${mk(2)}</div></div>`, 'is-night'),
    steps: ['그날 읽을 분량을 고릅니다. 3분이면 여덟 절쯤 됩니다.', '\'여기까지 읽었어요\'를 누르면, 다음 날 그다음 절부터 나옵니다.'],
    notes: [['4과부터', '요한복음을 1장부터 이어 읽습니다. 1과부터 3과까지는 아침 말씀을 떠올리며 하루를 돌아봅니다.'], ['자정이 넘었다면', '하루는 새벽 4시 30분에 바뀝니다. 그 전에 읽으시면 그날 저녁으로 셉니다.']],
  },
  {
    id: 'path', name: '여정과 속도',
    tile: `<div class="t-path">${[3, 3, 2, 3, 1, 0].map((n, i) => phase(n, 26, i === 4 ? 'ph-today' : '')).join('')}</div>`,
    picture: () => `<div class="legend">${[[1, '한 번 했어요'], [2, '두 번 했어요'], [3, '세 번 다 했어요'], [0, '오늘']].map(([n, t]) => `<div>${phase(n, 50, n === 0 ? 'ph-today' : '')}<span>${t}</span></div>`).join('')}</div>`,
    steps: ['동그라미 하나가 하루입니다. 아침, 낮, 저녁을 마칠 때마다 3분의 1씩 차오릅니다.', '테두리가 진한 동그라미가 오늘입니다.', '다른 날을 누르면 그날 말씀이 나옵니다. 다시 읽거나 미리 읽으셔도 오늘 순서는 바뀌지 않습니다.'],
    notes: [
      ['며칠 못 하셨을 때', '밀린 숙제는 없습니다. 며칠 만에 여시면 그사이 날짜만큼 앞으로 가 있으니, 오늘 말씀부터 읽으시면 됩니다.'],
      ['속도 바꾸기', '보통은 여섯 날에 한 과를 읽습니다. 모임에서 한 주에 두 과나 세 과씩 나간다면 설정에서 속도를 바꿔 주세요. 중심이 되는 날만 골라 보여 드립니다. 5과와 6과는 주기도를 배우는 과라서 여섯 날을 다 읽습니다.'],
      ['모임과 날을 맞추려면', '\'여정\'에서 그날을 열고 \'오늘 순서를 이날로 옮기기\'를 누르세요.'],
    ],
  },
  {
    id: 'record', name: '기록과 책',
    tile: '<div class="t-book"><i></i><i></i></div>',
    picture: () => mini(`<div class="mini-body" style="padding-top:18px"><strong style="font-size:15px">담은 말씀과 기도</strong><br><div class="mini-link" style="margin-top:6px"><span>책으로 받기</span>${mk(2)}</div>
      <div class="mini-note"><small>4과 첫째 날 아침<u>고치기${mk(1)}</u></small><i class="ln on" style="width:90%"></i><i class="ln on" style="width:52%"></i>${lines(80, 64)}</div></div>`),
    steps: ['담은 말씀과 적은 글이 날마다 모입니다. \'고치기\'를 누르면 그날로 가서 고칠 수 있습니다.', '\'책으로 받기\'를 누르면 첫날부터 적은 글이 한 권으로 묶여 나옵니다. 종이로 인쇄하거나 PDF 파일로 저장하시면 됩니다.'],
  },
  {
    id: 'group', name: '모임에 들어가기',
    tile: '<div class="t-group"><i></i><i></i></div>', sky: 'am',
    picture: () => `<div class="see"><div><h3>이끄미가 봅니다</h3><ul>${['이름', '지금 몇 과 몇째 날인지', '지난 7일 동안 읽었는지', '마지막으로 앱을 연 날'].map(t => `<li>${icon('check', 18)}<span>${t}</span></li>`).join('')}</ul></div>
      <div class="is-mine"><h3>나만 봅니다</h3><ul>${['담은 말씀', '질문에 적은 글', '기도'].map(t => `<li>${icon('note', 18)}<span>${t}</span></li>`).join('')}</ul></div></div>`,
    groups: [
      ['따르미로 들어가기', ['이끄미에게 초대 코드 여섯 자리를 받습니다.', '아래쪽 \'모임\'에서 \'초대 코드로 들어가기\'를 누르고 코드를 넣습니다.']],
      ['이끄미로 모임 만들기', ['아래쪽 \'모임\'에서 \'새 모임 만들기\'를 누르고 이름을 짓습니다.', '초대 코드가 나오면 따르미들에게 보냅니다.', '따르미들이 들어오면 지난 7일 동안 얼마나 읽었는지 보입니다.']],
    ],
    notes: [['로그인을 먼저', '모임은 로그인한 뒤에 쓸 수 있습니다. 모임에서 나가면 그때부터 이끄미에게 아무것도 보이지 않습니다.']],
  },
  {
    id: 'letters', name: '글과 답장',
    tile: '<div class="t-letter"><i></i><b></b></div>',
    picture: () => mini(`<div class="mini-letter"><strong>화요 소그룹</strong><small>바울 이끄미, 월요일</small>${lines(94, 86, 58)}</div><div class="mini-body"><strong>답장 쓰기${mk(2)}</strong><small>이끄미만 볼 수 있어요</small><div class="mini-pray" style="min-height:34px"></div></div>
      <div class="mini-tabs"><span>${icon('today', 17)}</span><span>${icon('path', 17)}</span><span>${icon('note', 17)}</span><span class="dotted">${icon('group', 17)}${mk(1)}</span></div>`),
    steps: ['이끄미가 글을 쓰면 아래쪽 \'모임\'에 노란 점이 생깁니다.', '글 아래에 답장을 쓰시면 됩니다. 이끄미만 읽고, 다른 따르미에게는 보이지 않으니 편하게 쓰세요.'],
    notes: [['이끄미라면', '\'모임\'에서 \'글 쓰기\'를 누르세요. 답장이 오면 노란 점이 생기고, 따르미 한 사람 한 사람에게 따로 대답할 수 있습니다.']],
  },
  {
    id: 'push', name: '알림 받기',
    tile: `<div class="t-icon">${icon('bell', 46)}</div>`,
    picture: () => mini(`<div class="mini-band" style="background:var(--am)"><em>아침</em><span>오전 6:00</span>${mk(1)}</div><div class="mini-band" style="background:var(--noon)"><em>낮</em><span>오후 12:30</span></div><div class="mini-band" style="background:var(--night);color:#fff"><em>저녁</em><span>오후 9:00</span></div>
      <div class="mini-sw"><span>이 시간에 알림 받기</span><u></u>${mk(2)}</div>`),
    steps: ['설정에서 \'만날 시간과 알림\'을 누릅니다. 시간을 누르면 바꿀 수 있습니다.', '\'이 시간에 알림 받기\'를 켭니다. 휴대폰이 물어보면 \'허용\'을 눌러 주세요.'],
    notes: [['아이폰은', '홈 화면에 추가한 앱으로 열어야 알림을 켤 수 있습니다. \'휴대폰에 설치하기\'를 먼저 해 주세요.']],
  },
  {
    id: 'install', name: '휴대폰에 설치하기',
    tile: `<div class="t-icon">${icon('phone', 50)}</div>`,
    picture: () => `<div class="pair" role="group" aria-label="휴대폰 고르기"><button class="pick" data-os="ios">아이폰</button><button class="pick" data-os="android">안드로이드</button></div><ol class="pics" id="os-steps"></ol>`,
    notes: [['카카오톡에서 여셨다면', '카카오톡 안에서 열린 화면이라 설치가 되지 않습니다. 메뉴에서 \'다른 브라우저로 열기\'를 누른 다음 따라 해 주세요.'], ['설치하면', '화면에 아이콘이 생겨서 바로 열 수 있습니다.']],
  },
  {
    id: 'login', name: '로그인하면',
    tile: `<div class="t-icon">${icon('key', 50)}</div>`,
    picture: () => `<table class="cmp"><thead><tr><td></td><th scope="col">로그인<br>없이</th><th scope="col">로그인<br>하면</th></tr></thead><tbody>
      ${[['말씀 읽고 글 적기', 1, 1], ['적은 글을 책으로 받기', 1, 1], ['휴대폰을 바꿔도 글이 남음', 0, 1], ['여러 기기에서 이어 보기', 0, 1], ['모임에 들어가기', 0, 1]].map(([t, a, b]) => `<tr><th scope="row">${t}</th>${[a, b].map(x => `<td>${x ? `<span class="yes" role="img" aria-label="됩니다">${icon('check', 18)}</span>` : '<span class="no" role="img" aria-label="안 됩니다"></span>'}</td>`).join('')}</tr>`).join('')}</tbody></table>`,
    notes: [['휴대폰을 바꾸셨다면', '새 휴대폰에서 같은 이메일로 로그인하세요. 적은 글이 그대로 나옵니다. 쓰던 휴대폰에서 로그인해 두셨어야 합니다.']],
  },
];

const FAQ = [
  ['알림이 오지 않아요', ['아이폰이라면 홈 화면에 추가한 앱으로 열어 알림을 켜셨는지 확인해 주세요.', '휴대폰 설정에서 이 앱의 알림이 허용되어 있는지, 방해 금지 모드가 켜져 있지는 않은지 살펴보세요.']],
  ['비밀번호를 잊었어요', ['로그인 화면에서 \'비밀번호를 잊었어요\'를 누르면 새 비밀번호를 정하는 메일을 보내 드립니다. 메일이 보이지 않으면 스팸함도 열어 보세요.']],
  ['인터넷이 안 되는 곳에 있어요', ['앱을 한 번이라도 여신 휴대폰이라면 인터넷 없이도 말씀을 읽고 글을 적을 수 있습니다. 로그인하셨다면 다시 연결될 때 계정에 저장됩니다.']],
  ['마침 표시를 잘못 눌렀어요', ['그날 그 시간을 다시 열면 맨 위에 \'마침 표시 풀기\'가 있습니다.']],
  ['모두 지우고 싶어요', ['설정에서 \'처음부터 다시 시작\'을 누르면 이 휴대폰에 있는 글이 지워집니다. 로그인하셨다면 계정에 있는 글은 남습니다.', '계정까지 지우려면 \'계정과 모임\'에서 \'계정 삭제\'를 누르세요. 지운 글은 되돌릴 수 없으니 먼저 책으로 받아 두세요.']],
];

const ALIAS = { day: null, '': null };

const OS = {
  ios: [
    ['사파리로 이 앱을 엽니다.', '<svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="17" cy="17" r="13"/><path d="M22 12l-3 7-7 3 3-7z" stroke-linejoin="round"/></svg>'],
    ['공유 버튼을 누릅니다. 보이지 않으면 점 세 개를 먼저 누르세요.', '<svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 14H8v14h18V14h-4M17 21V5M12 10l5-5 5 5"/></svg>'],
    ['\'홈 화면에 추가\'를 누릅니다.', '<svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><rect x="6" y="6" width="22" height="22" rx="5"/><path d="M17 12v10M12 17h10"/></svg>'],
  ],
  android: [
    ['크롬으로 이 앱을 엽니다.', '<svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="17" cy="17" r="13"/><circle cx="17" cy="17" r="5"/><path d="M17 12h11.5M12.8 19.6L7 9.8M21.2 19.6L15.6 29.6"/></svg>'],
    ['오른쪽 위 점 세 개를 누릅니다.', '<svg width="34" height="34" viewBox="0 0 34 34" fill="currentColor" aria-hidden="true"><circle cx="17" cy="8" r="2.8"/><circle cx="17" cy="17" r="2.8"/><circle cx="17" cy="26" r="2.8"/></svg>'],
    ['\'홈 화면에 추가\'나 \'앱 설치\'를 누릅니다.', '<svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="4" width="16" height="26" rx="3.5"/><path d="M17 11v9M13 16.5l4 4 4-4"/></svg>'],
  ],
};

// 맨 위 — 하루 세 번이 무엇인지 (눌러 보는 하늘)
const DAY = {
  morning: ['아침', 1, ['말씀을 읽습니다', '해설과 질문을 따라 생각합니다', '말없이 1분 앉습니다', '기도를 적습니다']],
  midday: ['낮', 2, ['아침에 담은 말씀을 다시 봅니다', '말없이 1분 앉습니다', '짧게 기도합니다']],
  evening: ['저녁', 3, ['요한복음을 조금 읽습니다', '하루를 돌아봅니다', '말없이 1분 앉습니다', '기도하고 마칩니다']],
};

// ------------------------------------------------------------
// 화면
// ------------------------------------------------------------
const stepList = (list) => `<ol class="stp">${list.map((t, i) => `<li>${mk(i + 1)}<span>${esc(t)}</span></li>`).join('')}</ol>`;

export function createHelp({ topic = null, onClose }) {
  const v = el('<div class="helpv" role="dialog" aria-modal="true" aria-label="사용법"><div class="helpv-in" tabindex="-1"></div></div>');
  const inner = v.querySelector('.helpv-in');
  let scrollBack = 0;

  function head(title, left) {
    return `<div class="help-head"><div class="top">
      <div class="top-side"><button class="ib" data-h="${left}" aria-label="${left === 'back' ? '사용법 차례로' : '사용법 닫기'}">${icon(left === 'back' ? 'back' : 'close')}</button></div>
      <p class="top-title">${title}</p>
      <div class="top-side top-right">${left === 'back' ? `<button class="ib" data-h="close" aria-label="사용법 닫기">${icon('close')}</button>` : ''}</div></div></div>`;
  }

  function index() {
    inner.innerHTML = `${head('사용법', 'close')}
      <section class="day" data-t="morning">
        <h1 class="h1">하루 세 번,<br>이렇게 합니다</h1>
        <div class="day-tabs" role="group" aria-label="아침, 낮, 저녁">${Object.entries(DAY).map(([k, d]) => `<button data-day="${k}">${d[0]}</button>`).join('')}</div>
        <div class="day-body"></div>
        <p class="day-note">세 번을 다 하지 못해도 괜찮습니다. 한 번만 한 날도 그만큼 채워집니다.</p>
      </section>
      <section class="help-sec"><h2 class="h2">그림으로 보기</h2>
        <div class="tiles">${TOPICS.map(t => `<button class="tile" data-topic="${t.id}"><span class="tile-pic ${t.sky ? 'is-' + t.sky : ''}" aria-hidden="true">${t.tile}</span><span class="tile-name">${t.name}</span></button>`).join('')}</div>
      </section>
      <section class="help-sec"><h2 class="h2">이럴 때는</h2>
        <div class="faq">${FAQ.map(([q, a]) => `<details><summary>${q}${icon('down', 20)}</summary>${a.map(p => `<p>${esc(p)}</p>`).join('')}</details>`).join('')}</div>
      </section>`;
    const day = inner.querySelector('.day');
    const paintDay = (k) => {
      day.dataset.t = k;
      const [, n, list] = DAY[k];
      day.querySelector('.day-body').innerHTML = `${phase(n, 96, 'ph-day')}<ol>${list.map((x, i) => `<li><b>${i + 1}</b>${x}</li>`).join('')}</ol>`;
      day.querySelectorAll('[data-day]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.day === k)));
    };
    day.querySelectorAll('[data-day]').forEach(b => b.addEventListener('click', () => paintDay(b.dataset.day)));
    paintDay('morning');
    inner.querySelectorAll('[data-topic]').forEach(b => b.addEventListener('click', () => { scrollBack = v.scrollTop; show(b.dataset.topic); }));
    bindHead();
    requestAnimationFrame(() => { v.scrollTop = scrollBack; });
  }

  function show(id) {
    const i = TOPICS.findIndex(t => t.id === id);
    const t = TOPICS[i];
    const next = TOPICS[i + 1];
    inner.innerHTML = `${head(t.name, 'back')}
      <div class="tp-pic ${t.dark ? 'is-night' : ''}">${t.picture()}</div>
      <div class="tp-text">
        ${t.steps ? stepList(t.steps) : ''}
        ${(t.groups || []).map(([h, l]) => `<h2 class="h2" style="margin:26px 0 12px">${h}</h2>${stepList(l)}`).join('')}
        ${(t.notes || []).map(([h, p]) => `<div class="tp-note"><h3>${h}</h3><p>${esc(p)}</p></div>`).join('')}
      </div>
      <div class="tp-foot">${next ? `<button class="btn" data-topic="${next.id}">다음: ${next.name}</button>` : '<button class="btn" data-h="back">차례로 돌아가기</button>'}</div>`;
    inner.querySelectorAll('[data-topic]').forEach(b => b.addEventListener('click', () => show(b.dataset.topic)));
    if (id === 'keep') demoKeep();
    if (id === 'type') demoType();
    if (id === 'install') demoInstall();
    bindHead();
    v.scrollTop = 0;
    inner.focus({ preventScroll: true });
  }

  function bindHead() {
    inner.querySelectorAll('[data-h]').forEach(b => b.addEventListener('click', () => (b.dataset.h === 'back' ? index() : onClose())));
  }

  async function demoKeep() {
    const box = inner.querySelector('#demo-verses'), say = inner.querySelector('#demo-say');
    const day = await getDay(4, 1);
    if (!box || !box.isConnected) return;
    let on = null;
    const list = morningVerses(day, Storage.getTranslation()).slice(0, 3);
    box.innerHTML = list.map(x => `<button class="v" data-v="${x.n}" aria-pressed="false"><span class="v-n">${x.n}</span><span class="v-t"><span>${esc(x.text)}</span></span></button>`).join('');
    box.querySelectorAll('.v').forEach(b => b.addEventListener('click', () => {
      on = on === +b.dataset.v ? null : +b.dataset.v;
      box.querySelectorAll('.v').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.v === on)));
      say.textContent = on ? `${on}절을 담았어요. 이렇게 하시면 됩니다.` : '풀었습니다. 다른 절도 눌러 보세요.';
    }));
  }
  async function demoType() {
    const day = await getDay(4, 1);
    const box = inner.querySelector('.live');
    if (!box) return;
    const paint = () => { box.querySelector('#live-sample').textContent = morningVerses(day, Storage.getTranslation())[0].text; };
    bindTypeControls(box, paint);
    paint();
  }
  function demoInstall() {
    const box = inner.querySelector('#os-steps');
    const paint = (os) => {
      box.innerHTML = OS[os].map(([t, pic], i) => `<li>${mk(i + 1)}<span class="pic">${pic}</span><span>${t}</span></li>`).join('');
      inner.querySelectorAll('[data-os]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.os === os)));
    };
    inner.querySelectorAll('[data-os]').forEach(b => b.addEventListener('click', () => paint(b.dataset.os)));
    paint(/Android/i.test(navigator.userAgent) ? 'android' : 'ios');
  }

  const id = topic in ALIAS ? ALIAS[topic] : topic;
  if (id && TOPICS.some(t => t.id === id)) show(id); else index();
  return v;
}

/** 지금 화면 위에 덮어서 열기 — 닫으면 쓰던 화면이 그대로 있음 */
export function openHelp(topic = null) {
  if (document.querySelector('.helpv.is-over')) return;
  const back = document.activeElement;
  let closed = false;
  const remove = () => {
    if (closed) return;
    closed = true;
    window.removeEventListener('popstate', remove);
    document.removeEventListener('keydown', onKey);
    v.remove();
    document.documentElement.classList.remove('no-scroll');
    if (back && back.isConnected && back.focus) back.focus({ preventScroll: true });
  };
  const onKey = (e) => { if (e.key === 'Escape') history.back(); };
  const v = createHelp({ topic: topic || null, onClose: () => history.back() });
  v.classList.add('is-over');
  // 휴대폰의 뒤로 가기로도 닫히게
  history.pushState({ help: true }, '');
  window.addEventListener('popstate', remove);
  document.addEventListener('keydown', onKey);
  document.documentElement.classList.add('no-scroll');
  document.body.appendChild(v);
  v.querySelector('.helpv-in').focus({ preventScroll: true });
}
