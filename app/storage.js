/**
 * 이 휴대폰에 적어 두는 곳 (localStorage)
 *
 * 로그인한 기기라면 여기서 바뀐 값이 sync-meta.js 장부를 거쳐 계정에도 저장됨.
 */

import { noteLocalChange } from './sync-meta.js';

// 값을 바꿀 때는 늘 이 두 함수를 거침 — 로그인한 기기라면 동기화 장부에 적힘
function _set(key, value) {
  const v = String(value);
  if (localStorage.getItem(key) === v) return;  // 같은 값이면 아무 일 없음
  localStorage.setItem(key, v);
  noteLocalChange(key);
}
function _remove(key) {
  if (localStorage.getItem(key) === null) return;
  localStorage.removeItem(key);
  noteLocalChange(key);
}

const STORAGE_KEYS = {
  USER_NAME: 'firststep:userName',
  DEFAULT_PACE: 'firststep:defaultPace',  // 'one' | 'two' | 'three' (한 과/두 과/세 과)
  NOTIFY_TIMES: 'firststep:notifyTimes',  // { morning, midday, evening }
  NOTIFY_ENABLED: 'firststep:notifyEnabled',  // true | false

  // 진도
  CURRENT_LESSON: 'firststep:currentLesson',  // 1, 2, ...
  CURRENT_DAY: 'firststep:currentDay',  // 1~6
  WEEK_START_DATE: 'firststep:weekStartDate',  // ISO 날짜 문자열
  WEEK_PACE: 'firststep:weekPace',  // 이번 주 속도 ('one' | 'two' | 'three')
  LAST_ADVANCE_DATE: 'firststep:lastAdvanceDate',  // 마지막으로 진도 이동한 날 (ISO)

  // 글씨 크기 ('small' | 'medium' | 'large') — 기본 'medium'
  TEXT_SIZE: 'firststep:textSize',

  // 잠잠히 머무는 동안 자연의 소리 — 기본 켜짐 ('on' | 'off')
  NATURE_SOUND: 'firststep:natureSound',

  // 푸시 알림 자리
  PUSH_ENABLED: 'firststep:pushEnabled',  // 'true' | 'false'
  PUSH_TOKEN: 'firststep:pushToken',       // FCM 토큰

  // 마지막으로 속도 확인한 과 (이 과가 현재 과보다 작으면 새 과 시작이라 속도 묻기)
  LAST_PACE_CHECK_LESSON: 'firststep:lastPaceCheckLesson',

  // 세션 완료 기록 (날짜별)
  // 예: firststep:session:2026-05-05:morning = 'done'
  SESSION_PREFIX: 'firststep:session:',

  // 한 마디 기도 기록
  // 예: firststep:prayer:1:1:morning = "주님께 적은 한 마디"
  PRAYER_PREFIX: 'firststep:prayer:',

  // 온보딩 완료 플래그
  ONBOARDING_DONE: 'firststep:onboardingDone',
};

const Storage = {
  // 이름
  getUserName() {
    return localStorage.getItem(STORAGE_KEYS.USER_NAME) || '';
  },
  setUserName(name) {
    _set(STORAGE_KEYS.USER_NAME, name);
  },

  // 기본 속도
  getDefaultPace() {
    return localStorage.getItem(STORAGE_KEYS.DEFAULT_PACE) || 'one';
  },
  setDefaultPace(pace) {
    _set(STORAGE_KEYS.DEFAULT_PACE, pace);
  },

  // 알림 시간
  getNotifyTimes() {
    const stored = localStorage.getItem(STORAGE_KEYS.NOTIFY_TIMES);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {
        return null;
      }
    }
    // 기본값
    return {
      morning: '06:00',
      midday: '12:30',
      evening: '21:00',
    };
  },
  setNotifyTimes(times) {
    _set(STORAGE_KEYS.NOTIFY_TIMES, JSON.stringify(times));
  },

  getNotifyEnabled() {
    const stored = localStorage.getItem(STORAGE_KEYS.NOTIFY_ENABLED);
    if (stored === null) return true;  // 기본값: 켬
    return stored === 'true';
  },
  setNotifyEnabled(enabled) {
    _set(STORAGE_KEYS.NOTIFY_ENABLED, enabled ? 'true' : 'false');
  },

  // 처음 준비를 마쳤는지
  isOnboardingDone() {
    return localStorage.getItem(STORAGE_KEYS.ONBOARDING_DONE) === 'true';
  },
  setOnboardingDone() {
    _set(STORAGE_KEYS.ONBOARDING_DONE, 'true');
  },

  // 진도
  getCurrentLesson() {
    const stored = localStorage.getItem(STORAGE_KEYS.CURRENT_LESSON);
    return stored ? parseInt(stored, 10) : 1;
  },
  setCurrentLesson(lessonId) {
    _set(STORAGE_KEYS.CURRENT_LESSON, String(lessonId));
  },

  getCurrentDay() {
    const stored = localStorage.getItem(STORAGE_KEYS.CURRENT_DAY);
    return stored ? parseInt(stored, 10) : 1;
  },
  setCurrentDay(dayIndex) {
    _set(STORAGE_KEYS.CURRENT_DAY, String(dayIndex));
  },

  getWeekPace() {
    return localStorage.getItem(STORAGE_KEYS.WEEK_PACE) || this.getDefaultPace();
  },
  setWeekPace(pace) {
    _set(STORAGE_KEYS.WEEK_PACE, pace);
  },

  // 마지막으로 진도 이동한 날 (ISO 형식 'YYYY-MM-DD')
  // 빈 값이면 아직 한 번도 이동 안 한 것 (새 사용자)
  getLastAdvanceDate() {
    return localStorage.getItem(STORAGE_KEYS.LAST_ADVANCE_DATE) || '';
  },
  setLastAdvanceDate(isoDate) {
    _set(STORAGE_KEYS.LAST_ADVANCE_DATE, isoDate);
  },

  // 글씨 크기 (1~5, 기본 3)
  getTextSize() {
    const stored = localStorage.getItem(STORAGE_KEYS.TEXT_SIZE);
    const n = parseInt(stored, 10);
    if (!isNaN(n) && n >= 1 && n <= 5) return n;
    return 2;  // 기본값 — 작게 (최소 바로 윗단계. 필요하면 각자 A+로 키움)
  },
  setTextSize(size) {
    const n = parseInt(size, 10);
    if (isNaN(n) || n < 1 || n > 5) return;
    _set(STORAGE_KEYS.TEXT_SIZE, String(n));
  },

  // 자연의 소리 토글 (잠잠히 머무는 동안) — 기본 켜짐
  isNatureSoundOn() {
    const stored = localStorage.getItem(STORAGE_KEYS.NATURE_SOUND);
    if (stored === null) return true;  // 기본 켜짐
    return stored === 'on';
  },
  setNatureSoundOn(on) {
    _set(STORAGE_KEYS.NATURE_SOUND, on ? 'on' : 'off');
  },

  // 푸시 알림 — 기본 꺼짐
  isPushEnabled() {
    return localStorage.getItem(STORAGE_KEYS.PUSH_ENABLED) === 'true';
  },
  setPushEnabled(enabled) {
    _set(STORAGE_KEYS.PUSH_ENABLED, enabled ? 'true' : 'false');
  },

  // FCM 토큰
  getPushToken() {
    return localStorage.getItem(STORAGE_KEYS.PUSH_TOKEN) || '';
  },
  setPushToken(token) {
    if (token) {
      _set(STORAGE_KEYS.PUSH_TOKEN, token);
    } else {
      _remove(STORAGE_KEYS.PUSH_TOKEN);
    }
  },

  // 마지막 속도 확인한 과
  getLastPaceCheckLesson() {
    const stored = localStorage.getItem(STORAGE_KEYS.LAST_PACE_CHECK_LESSON);
    return stored ? parseInt(stored, 10) : 0;
  },
  setLastPaceCheckLesson(lessonId) {
    _set(STORAGE_KEYS.LAST_PACE_CHECK_LESSON, String(lessonId));
  },

  // 디버그 - 모든 데이터 초기화
  clearAll() {
    // 풍성한 삶으로 첫걸음 키만 지우기 (다른 앱 데이터 안 건드림)
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith('firststep:') || key.startsWith('firststep-draft:'))) {
        keys.push(key);
      }
    }
    keys.forEach(key => localStorage.removeItem(key));
  },

  // 세션 완료 기록 (날짜별 - 오늘 무엇을 했는지)
  // sessionType: 'morning' | 'midday' | 'evening'
  // dateStr: 'YYYY-MM-DD'
  isSessionDone(dateStr, sessionType) {
    return localStorage.getItem(STORAGE_KEYS.SESSION_PREFIX + dateStr + ':' + sessionType) === 'done';
  },
  markSessionDone(dateStr, sessionType) {
    _set(STORAGE_KEYS.SESSION_PREFIX + dateStr + ':' + sessionType, 'done');
  },

  // 일별 완료 기록 (이 과의 어떤 일을 했는지 - 일 목록 화면용)
  // 키 형태: firststep:dayDone:1:3:morning  (1과 셋째 날 아침)
  isDaySessionDone(lessonId, dayIndex, sessionType) {
    return localStorage.getItem(`firststep:dayDone:${lessonId}:${dayIndex}:${sessionType}`) === 'done';
  },
  markDaySessionDone(lessonId, dayIndex, sessionType) {
    _set(`firststep:dayDone:${lessonId}:${dayIndex}:${sessionType}`, 'done');
  },
  // 마침 해제 (사용자가 직접 풀거나, 다시 하고 싶을 때)
  unmarkDaySessionDone(lessonId, dayIndex, sessionType) {
    _remove(`firststep:dayDone:${lessonId}:${dayIndex}:${sessionType}`);
  },
  // 오늘 날짜 기준 마침도 함께 해제 (오늘 마쳤던 세션만 의미 있음)
  unmarkTodaySession(dateStr, sessionType) {
    _remove(STORAGE_KEYS.SESSION_PREFIX + dateStr + ':' + sessionType);
  },

  // 어떤 일이 "어느 정도라도" 마쳐졌는지 (세 세션 중 하나라도)
  isDayStarted(lessonId, dayIndex) {
    return ['morning', 'midday', 'evening'].some(t =>
      this.isDaySessionDone(lessonId, dayIndex, t)
    );
  },
  // 어떤 일이 "완전히" 마쳐졌는지 (세 세션 다)
  isDayFullyDone(lessonId, dayIndex) {
    return ['morning', 'midday', 'evening'].every(t =>
      this.isDaySessionDone(lessonId, dayIndex, t)
    );
  },

  // 한 마디 기도 저장
  // lessonId: 1, dayIndex: 1, sessionType: 'morning'
  getPrayer(lessonId, dayIndex, sessionType) {
    return localStorage.getItem(
      STORAGE_KEYS.PRAYER_PREFIX + lessonId + ':' + dayIndex + ':' + sessionType
    ) || '';
  },
  setPrayer(lessonId, dayIndex, sessionType, text) {
    if (text && text.trim()) {
      _set(
        STORAGE_KEYS.PRAYER_PREFIX + lessonId + ':' + dayIndex + ':' + sessionType,
        text.trim()
      );
    } else {
      // 다 지웠으면 기록도 지움 (예전에는 지운 글이 그대로 남았음)
      _remove(STORAGE_KEYS.PRAYER_PREFIX + lessonId + ':' + dayIndex + ':' + sessionType);
    }
  },

  // 말씀 담기 — 하루에 한 절. 절 번호를 적어 둠 (글은 번역에 맞춰 그때그때 꺼냄)
  // 키: firststep:keep:{과}:{날} = "105"
  getKeep(lessonId, dayIndex) {
    const n = parseInt(localStorage.getItem(`firststep:keep:${lessonId}:${dayIndex}`), 10);
    return isNaN(n) ? null : n;
  },
  setKeep(lessonId, dayIndex, verse) {
    const key = `firststep:keep:${lessonId}:${dayIndex}`;
    if (verse === null || verse === undefined) _remove(key);
    else _set(key, String(verse));
  },

  // 질문에 적은 글 — 아침(들여다보기)과 저녁(돌아보기)
  // 키: firststep:answer:{과}:{날}:{morning|evening}
  getAnswer(lessonId, dayIndex, sessionType) {
    return localStorage.getItem(`firststep:answer:${lessonId}:${dayIndex}:${sessionType}`) || '';
  },
  setAnswer(lessonId, dayIndex, sessionType, text) {
    const key = `firststep:answer:${lessonId}:${dayIndex}:${sessionType}`;
    const t = (text || '').trim();
    if (t) _set(key, t); else _remove(key);
  },

  // 번역 — 한 번 고르면 다음에도 그대로 ('saebeon' | 'gaeyeok')
  getTranslation() {
    return localStorage.getItem('firststep:translation') === 'gaeyeok' ? 'gaeyeok' : 'saebeon';
  },
  setTranslation(t) {
    _set('firststep:translation', t === 'gaeyeok' ? 'gaeyeok' : 'saebeon');
  },

  // 적은 글 모두 — 과·날·때마다 한 묶음 (기록 화면과 책에서 씀)
  // [{ lessonId, dayIndex, sessionType, keep, answer, lords, prayer }]
  getAllNotes() {
    const map = new Map();
    const at = (l, d, s) => {
      const k = `${l}:${d}:${s}`;
      if (!map.has(k)) map.set(k, { lessonId: +l, dayIndex: +d, sessionType: s, keep: null, answer: '', lords: '', prayer: '' });
      return map.get(k);
    };
    for (let i = 0; i < localStorage.length; i++) {
      const m = /^firststep:(prayer|answer|lords|keep):(\d+):(\d+)(?::(morning|midday|evening))?$/.exec(localStorage.key(i) || '');
      if (!m) continue;
      const v = (localStorage.getItem(m[0]) || '').trim();
      if (!v) continue;
      const note = at(m[2], m[3], m[4] || 'morning');
      if (m[1] === 'keep') note.keep = parseInt(v, 10); else note[m[1]] = v;
    }
    return Array.from(map.values());
  },

  // 모든 기도 가져오기 (기록 화면용)
  getAllPrayers() {
    const prayers = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(STORAGE_KEYS.PRAYER_PREFIX)) {
        const parts = key.replace(STORAGE_KEYS.PRAYER_PREFIX, '').split(':');
        if (parts.length === 3) {
          prayers.push({
            lessonId: parseInt(parts[0], 10),
            dayIndex: parseInt(parts[1], 10),
            sessionType: parts[2],
            text: localStorage.getItem(key),
          });
        }
      }
    }
    return prayers;
  },

  // 통독 진도 트래커 (4과부터 사용)
  // 어디까지 읽었는지 절 번호로 저장
  // 키: firststep:read:lesson4:lastVerse → 18 (요한복음 1장 18절까지 읽음)
  // 책-장이 바뀌면 별도 키 (5과부터 확장 시)
  getReadingProgress(book, chapter) {
    const key = `firststep:read:${book}:${chapter}:lastVerse`;
    const v = localStorage.getItem(key);
    return v ? parseInt(v, 10) : 0;  // 0 = 아직 시작 안 함
  },
  setReadingProgress(book, chapter, lastVerse) {
    const key = `firststep:read:${book}:${chapter}:lastVerse`;
    _set(key, String(lastVerse));
  },
  // 통독 분량 선택 기억 (사용자가 다음에 들어올 때 같은 분량으로)
  getReadingSize() {
    return localStorage.getItem('firststep:readingSize') || '3';  // '3'|'5'|'7'|'10'
  },
  setReadingSize(size) {
    _set('firststep:readingSize', String(size));
  },

  // 저녁 요한복음 — 지금 몇 장을 읽고 있는지 (4~10과). 한 장을 다 읽으면 다음 장으로 넘어감
  getReadingChapter(book) {
    const key = `firststep:reading:${book}:chapter`;
    const v = localStorage.getItem(key);
    return v ? parseInt(v, 10) : 1;  // 기본 1장부터
  },
  setReadingChapter(book, chapter) {
    const key = `firststep:reading:${book}:chapter`;
    _set(key, String(chapter));
  },

  // 그날 저녁에 읽은 데 — 다시 열어도 그날 읽은 만큼 그대로 보이게
  // 키: firststep:read:day:{과}:{날} = "3:1-8,3:9-16"
  getReadToday(lessonId, dayIndex) {
    const v = localStorage.getItem(`firststep:read:day:${lessonId}:${dayIndex}`) || '';
    return v.split(',').map(x => /^(\d+):(\d+)-(\d+)$/.exec(x)).filter(Boolean)
      .map(m => ({ chapter: +m[1], start: +m[2], end: +m[3] }));
  },
  addReadToday(lessonId, dayIndex, r) {
    const list = this.getReadToday(lessonId, dayIndex);
    const last = list[list.length - 1];
    if (last && last.chapter === r.chapter && last.end + 1 === r.start) last.end = r.end;
    else list.push(r);
    _set(`firststep:read:day:${lessonId}:${dayIndex}`, list.map(x => `${x.chapter}:${x.start}-${x.end}`).join(','));
  },

  // 주기도 자기 말 저장 (5·6과 아침 세션에서 사용)
  // 키: firststep:lords:{lessonId}:{dayIndex}
  getLordsEntry(lessonId, dayIndex) {
    return localStorage.getItem(`firststep:lords:${lessonId}:${dayIndex}`) || '';
  },
  setLordsEntry(lessonId, dayIndex, text) {
    const key = `firststep:lords:${lessonId}:${dayIndex}`;
    if (text && text.trim()) {
      _set(key, text.trim());
    } else {
      _remove(key);
    }
  },

  // 모든 주기도 자기 입력 가져오기
  getAllLordsEntries() {
    const entries = [];
    const prefix = 'firststep:lords:';
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        const parts = key.replace(prefix, '').split(':');
        if (parts.length === 2) {
          entries.push({
            lessonId: parseInt(parts[0], 10),
            dayIndex: parseInt(parts[1], 10),
            text: localStorage.getItem(key) || '',
          });
        }
      }
    }
    return entries;
  },
};

export default Storage;
