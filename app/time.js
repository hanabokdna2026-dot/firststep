/**
 * 시간 헬퍼
 *
 * - 현재 시간대 인식 (아침/낮/저녁)
 * - 날짜 포맷 (한국어, ISO)
 * - 다음 세션 시간 계산
 */

// ==========================================
// 한국 시간 기준으로 계산
// ------------------------------------------
// 기기의 시간대 설정과 상관없이 늘 서울 시간으로 아침·낮·저녁과 오늘 날짜를 정함.
// 휴대폰의 자동 시간대가 꺼져 있거나 브라우저가 시간대를 UTC로 알려주면
// 기기 시각이 9시간 어긋나 낮과 밤이 뒤바뀌어 보이던 문제를 막기 위함.
// 알림을 보내는 서버(functions)도 서울 시간 기준이라 서로 맞춰짐.
// Intl을 못 쓰는 오래된 기기에서는 기기 시각으로 대신함.
// ==========================================
const KOREA_TZ = 'Asia/Seoul';
let koreaFormatter;

function getKoreaFormatter() {
  if (koreaFormatter !== undefined) return koreaFormatter;
  try {
    koreaFormatter = new Intl.DateTimeFormat('en-US', {
      timeZone: KOREA_TZ,
      year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
      hourCycle: 'h23',
    });
    if (typeof koreaFormatter.formatToParts !== 'function') koreaFormatter = null;
  } catch (e) {
    koreaFormatter = null;
  }
  return koreaFormatter;
}

// 서울 시간의 연·월·일·시·분·초
export function getKoreaParts(date = new Date()) {
  const fmt = getKoreaFormatter();
  if (fmt) {
    try {
      const p = {};
      fmt.formatToParts(date).forEach(part => { p[part.type] = part.value; });
      let hour = parseInt(p.hour, 10);
      if (hour === 24) hour = 0;  // 일부 오래된 사파리가 자정을 24로 표기
      const parts = {
        year: parseInt(p.year, 10),
        month: parseInt(p.month, 10),
        day: parseInt(p.day, 10),
        hour,
        minute: parseInt(p.minute, 10),
        second: parseInt(p.second, 10),
      };
      if (Object.values(parts).every(n => !isNaN(n))) return parts;
    } catch (e) { /* 아래 기기 시각으로 */ }
  }
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour: date.getHours(),
    minute: date.getMinutes(),
    second: date.getSeconds(),
  };
}

// "07:30" → 분 단위 숫자 (450)
function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

// "07:30" → "오전 7:30"
export function formatKoreanTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const period = h < 12 ? '오전' : '오후';
  const displayH = h === 0 ? 12 : (h > 12 ? h - 12 : h);
  return `${period} ${displayH}:${String(m).padStart(2, '0')}`;
}

// 분 → "7시 / 1시 / 10시" 같은 짧은 표현
export function formatKoreanShortTime(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const period = h < 12 ? '오전' : '오후';
  const displayH = h === 0 ? 12 : (h > 12 ? h - 12 : h);
  if (m === 0) {
    return `${period} ${displayH}시`;
  }
  return `${period} ${displayH}시 ${m}분`;
}

// 현재 시간 - 자연스럽게 (예: "오후 1시 32분")
export function formatCurrentTime(date = new Date()) {
  const { hour: h, minute: m } = getKoreaParts(date);
  const hhmm = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return formatKoreanShortTime(hhmm);
}

// 오늘 날짜 ISO (YYYY-MM-DD)
// 하루는 새벽 4시 30분에 시작함 — 자정을 넘겨 저녁 말씀을 읽어도 그날로 셈
const DAY_STARTS_MIN = 4 * 60 + 30;
export function getTodayISO(date = new Date()) {
  const { year, month, day } = getKoreaParts(new Date(date.getTime() - DAY_STARTS_MIN * 60000));
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// 한국어 날짜 (요일 빼고)
// 예: "2026년 5월 5일"
export function formatKoreanDate(date = new Date()) {
  const { year, month, day } = getKoreaParts(date);
  return `${year}년 ${month}월 ${day}일`;
}

// 현재 시간대 판별
// 고정 시간대로 어느 자리가 활성화될지 결정 (사용자의 만날 시간과 무관)
// - 04:30 ~ 11:59 → 'morning' (아침)
// - 12:00 ~ 17:59 → 'midday' (낮)
// - 18:00 ~ 04:29 → 'evening' (저녁)
//
// 사용자의 '만날 시간'은 자기 약속으로만 기록됨 — 활성 자리에는 영향 없음
export function getCurrentSessionType() {
  const { hour, minute } = getKoreaParts();
  const nowMin = hour * 60 + minute;

  const morningStart = 4 * 60 + 30;   // 04:30
  const middayStart = 12 * 60;        // 12:00
  const eveningStart = 18 * 60;       // 18:00

  if (nowMin >= morningStart && nowMin < middayStart) {
    return 'morning';
  }
  if (nowMin >= middayStart && nowMin < eveningStart) {
    return 'midday';
  }
  // 18:00 ~ 다음 날 04:29 (자정 넘는 자리도 포함)
  return 'evening';
}

// 세션 타입 → 한글 라벨
export function getSessionLabel(type) {
  switch (type) {
    case 'morning': return '아침';
    case 'midday': return '낮';
    case 'evening': return '저녁';
    default: return '';
  }
}
