/**
 * 알림 켜고 끄기
 *
 * 휴대폰의 허락을 받고, 알림 주소(토큰)를 받아 만날 시간과 함께 서버에 적어 둠.
 * 서버(functions)가 1분마다 보고 그 시간이 된 사람에게 알림을 보냄.
 */

import Storage from './storage.js';
import { VAPID_KEY } from './firebase-config.js';
import { getFirebaseApp, getDbKit, loadSdk } from './firebase-core.js';

let firebaseApp = null;
let messaging = null;
let firestore = null;

// "4:30" → ["04:30"] (서버가 분마다 찾는 꼴)
function timeToSlots(time) {
  if (!time || !/^\d{1,2}:\d{2}$/.test(time)) return [];
  const [h, m] = time.split(':').map(Number);
  const slotStr = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  return [slotStr];
}

// 아침·낮·저녁 시간을 서버가 찾는 목록으로
function buildScheduledSlots(meetingTimes) {
  const allSlots = new Set();
  for (const time of Object.values(meetingTimes)) {
    if (!time) continue;
    timeToSlots(time).forEach(s => allSlots.add(s));
  }
  return Array.from(allSlots).sort();
}

/**
 * Firebase SDK 동적으로 로드 + 초기화
 * 처음 한 번만 실행됨
 */
async function ensureFirebase() {
  if (firebaseApp) return { firebaseApp, messaging, firestore };

  // 계정·동기화와 같은 Firebase 앱을 함께 씀 (firebase-core.js)
  const app = await getFirebaseApp();
  const { getMessaging, getToken, isSupported } = await loadSdk('firebase-messaging');
  const { db, F } = await getDbKit();

  // 환경이 푸시 지원하는지 (iOS 16.4+, Android, 데스크톱 등)
  const supported = await isSupported();
  if (!supported) {
    throw new Error('이 브라우저에서는 알림을 받을 수 없습니다.');
  }

  firebaseApp = app;
  messaging = getMessaging(app);
  firestore = db;

  // helper 함수 보관
  ensureFirebase._helpers = { getToken, doc: F.doc, setDoc: F.setDoc, deleteDoc: F.deleteDoc };

  return { firebaseApp, messaging, firestore };
}

/**
 * 알림이 이 환경에서 사용 가능한지 점검
 */
export function isPushSupported() {
  if (!('serviceWorker' in navigator)) return false;
  if (!('PushManager' in window)) return false;
  if (!('Notification' in window)) return false;
  return true;
}

/**
 * 사용자가 이미 알림을 허용했는지
 */
export function getNotificationPermission() {
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission;  // 'default' | 'granted' | 'denied'
}

/**
 * 알림 허용 받기 + FCM 토큰 받기 + Firestore에 저장
 *
 * @returns {Promise<{success: boolean, message: string}>}
 */
export async function enablePushNotifications() {
  if (!isPushSupported()) {
    return { success: false, message: '이 브라우저에서는 알림을 받을 수 없습니다. 아이폰은 사파리로 열어 홈 화면에 추가한 다음 그 앱에서 켜 주세요.' };
  }

  // iOS PWA는 홈 화면에 추가된 자리에서만 푸시 가능
  // standalone 모드인지 점검
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches
    || window.navigator.standalone === true;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);

  if (isIOS && !isStandalone) {
    return {
      success: false,
      message: '아이폰은 홈 화면에 추가한 앱에서만 알림을 받을 수 있습니다. 사파리에서 공유 버튼을 누르고 "홈 화면에 추가"를 고른 다음, 새로 생긴 아이콘으로 열어 켜 주세요.'
    };
  }

  // 알림 허용 받기
  let permission = Notification.permission;
  if (permission === 'default') {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    return { success: false, message: '휴대폰에서 이 앱의 알림이 막혀 있습니다. 휴대폰 설정에서 알림을 허용으로 바꾸고 다시 눌러 주세요.' };
  }

  try {
    // Firebase 초기화
    const { messaging, firestore } = await ensureFirebase();
    const { getToken, doc, setDoc } = ensureFirebase._helpers;

    // 메인 SW 자리 받기 (sw.js에 Firebase 짜임이 같이 들어 있음)
    let swRegistration;
    try {
      swRegistration = await navigator.serviceWorker.ready;
      if (!swRegistration) {
        throw new Error('Service Worker가 등록되어 있지 않아요');
      }
    } catch (swErr) {
      console.error('Service Worker 자리 받기 실패:', swErr);
      return { success: false, message: '알림을 준비하지 못했습니다. 앱을 닫았다가 다시 열어 주세요. (' + swErr.message + ')' };
    }

    // FCM 토큰 받기
    let token;
    try {
      token = await getToken(messaging, {
        vapidKey: VAPID_KEY,
        serviceWorkerRegistration: swRegistration,
      });
    } catch (tokenErr) {
      console.error('토큰 받기 실패:', tokenErr);
      return { success: false, message: '알림을 준비하지 못했습니다. 잠시 뒤에 다시 눌러 주세요. (' + tokenErr.message + ')' };
    }

    if (!token) {
      return { success: false, message: '알림을 준비하지 못했습니다. 잠시 뒤에 다시 눌러 주세요.' };
    }

    // 사용자 ID — 토큰을 그대로 ID로 (사용자별로 고유함)
    // 토큰 길이가 길어서, 짧게 해시하지 말고 그냥 토큰을 키로 쓰기
    Storage.setPushToken(token);

    // Firestore에 토큰 + 약속 시간 + cron 자리 저장
    const meetingTimes = Storage.getNotifyTimes();
    const userDoc = doc(firestore, 'pushUsers', token);

    const meetingTimesObj = {
      morning: meetingTimes.morning || '06:00',
      midday: meetingTimes.midday || '12:30',
      evening: meetingTimes.evening || '21:00',
    };

    await setDoc(userDoc, {
      token: token,
      meetingTimes: meetingTimesObj,
      scheduledSlots: buildScheduledSlots(meetingTimesObj),  // cron 자리들 미리 짜둠
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul',
      enabled: true,
      lastUpdated: new Date().toISOString(),
    });

    Storage.setPushEnabled(true);
    return { success: true, message: '알림을 켰습니다. 정하신 시간에 알려 드릴게요.' };
  } catch (err) {
    console.error('푸시 허용 실패:', err);
    return { success: false, message: '알림을 준비하지 못했습니다. 잠시 뒤에 다시 눌러 주세요.' };
  }
}

/**
 * 알림 끄기 — Firestore에서 사용자 자리 삭제
 */
export async function disablePushNotifications() {
  const token = Storage.getPushToken();
  if (!token) {
    Storage.setPushEnabled(false);
    return { success: true, message: '알림을 껐습니다.' };
  }

  try {
    const { firestore } = await ensureFirebase();
    const { doc, deleteDoc } = ensureFirebase._helpers;
    const userDoc = doc(firestore, 'pushUsers', token);
    await deleteDoc(userDoc);
  } catch (err) {
    console.warn('Firestore에서 사용자 자리 삭제 실패:', err);
    // 삭제 실패해도 로컬 자리는 끔
  }

  Storage.setPushEnabled(false);
  Storage.setPushToken('');
  return { success: true, message: '알림을 껐습니다.' };
}

/**
 * 약속 시간 갱신 — 사용자가 시간을 바꾸면 Firestore도 갱신
 */
export async function updateMeetingTimes() {
  if (!Storage.isPushEnabled()) return;

  const token = Storage.getPushToken();
  if (!token) return;

  try {
    const { firestore } = await ensureFirebase();
    const { doc, setDoc } = ensureFirebase._helpers;
    const meetingTimes = Storage.getNotifyTimes();
    const userDoc = doc(firestore, 'pushUsers', token);

    const meetingTimesObj = {
      morning: meetingTimes.morning || '06:00',
      midday: meetingTimes.midday || '12:30',
      evening: meetingTimes.evening || '21:00',
    };

    // 토큰과 켜짐 표시도 함께 저장 — 서버에서 문서가 지워진 뒤에도 (무효 토큰 정리 등)
    // 앱을 다시 열면 문서가 새로 만들어져 알림이 다시 이어지게 함 (보안 규칙이 이 두 값을 요구함)
    await setDoc(userDoc, {
      token: token,
      enabled: true,
      meetingTimes: meetingTimesObj,
      scheduledSlots: buildScheduledSlots(meetingTimesObj),  // cron 자리도 같이 갱신
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul',
      lastUpdated: new Date().toISOString(),
    }, { merge: true });
  } catch (err) {
    console.warn('약속 시간 갱신 실패:', err);
  }
}
