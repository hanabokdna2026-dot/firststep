/**
 * 풍성한 첫걸음 — 매일 약속 시간에 푸시 알림 발송
 *
 * 1분마다 돌면서, 만날 시간이 된 사람들에게 알림을 보냄.
 * 이끄미가 보낸 글 알림(letters.js)도 여기서 함께 처리함.
 */

const { onSchedule } = require('firebase-functions/v2/scheduler');
const admin = require('firebase-admin');
const { sendLetterNotices } = require('./letters');

admin.initializeApp();

// ========================================
// 푸시 메시지 — 시간대별 안내
// ========================================
const MESSAGES = {
  morning: [
    { title: '아침 말씀', body: '오늘 읽을 말씀이 준비되어 있습니다.' },
    { title: '아침 말씀', body: '하루를 시작하기 전에 잠깐 앉아 읽어 보세요.' },
    { title: '아침 말씀', body: '마음에 남는 절을 하나 담아 두세요. 낮에 다시 보여 드릴게요.' },
  ],
  midday: [
    { title: '낮 말씀', body: '아침에 담아 둔 말씀을 다시 읽을 시간입니다.' },
    { title: '낮 말씀', body: '하던 일을 멈추고 1분만 앉아 보세요.' },
    { title: '낮 말씀', body: '점심은 드셨어요? 말씀 한 구절도 함께 읽어 보세요.' },
  ],
  evening: [
    { title: '저녁 말씀', body: '오늘 하루는 어떠셨어요? 잠깐 돌아볼 시간입니다.' },
    { title: '저녁 말씀', body: '주무시기 전에 말씀을 조금 읽어 보세요.' },
    { title: '저녁 말씀', body: '오늘 못 읽으셨어도 괜찮습니다. 지금 한 구절만 읽어 보세요.' },
  ],
};

function pickMessage(sessionType) {
  const list = MESSAGES[sessionType];
  return list[Math.floor(Math.random() * list.length)];
}

// ========================================
// 매 시간 실행되는 cron job
// 갱신: 2026-05-08 — Cloud Scheduler 자리 강제 재짜임
// ========================================
exports.sendDailyReminders = onSchedule(
  {
    schedule: 'every 1 minutes',  // 1분마다 — 약속 시간 정확히 짚기
    timeZone: 'Asia/Seoul',
    region: 'asia-northeast3',
  },
  async (event) => {
    console.log('sendDailyReminders 실행 시작:', new Date().toISOString());
    const db = admin.firestore();
    const messaging = admin.messaging();

    // 이끄미가 보낸 글 알림 (있을 때만)
    try {
      await sendLetterNotices(db, messaging, () => admin.firestore.FieldValue.delete());
    } catch (err) {
      console.error('글 알림 처리 실패:', err);
    }

    // 지금 cron 자리 — Asia/Seoul 짜임 (HH:MM)
    // 짚어둘 자리: 사용자 시간대가 다 다를 수 있는데, 우리 짜임은 거의 다 한국 자리.
    // 그래서 일단 Seoul 자리 기준으로 가져오고, 다른 시간대 사용자도 짚도록 짜임 둠.
    const now = new Date();
    const seoulNow = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(now);
    let [seoulH, seoulM] = seoulNow.split(':').map(Number);
    if (seoulH === 24) seoulH = 0;
    // 1분 단위 짜임 (cron이 매 분에 돔)
    const currentSlot = String(seoulH).padStart(2, '0') + ':' + String(seoulM).padStart(2, '0');
    console.log(`현재 cron 자리: ${currentSlot} (Asia/Seoul)`);

    // scheduledSlots에 현재 자리가 들어 있는 사용자만 가져오기
    // 이러면 매 cron마다 모든 사용자 짚지 않아도 되어 효율 높음
    const snapshot = await db.collection('pushUsers')
      .where('enabled', '==', true)
      .where('scheduledSlots', 'array-contains', currentSlot)
      .get();

    if (snapshot.empty) {
      // 1분마다 도니까 — 닿는 사용자 없는 게 보통. 로그 안 짜두 됨.
      return;
    }
    console.log(`사용자 ${snapshot.size}명 짚어봄`);

    let sentCount = 0;
    let invalidCount = 0;

    // 각 사용자의 시간대 기준으로 — 그 사용자의 약속 시간이 지금인지 점검
    const promises = snapshot.docs.map(async (docSnap) => {
      const data = docSnap.data();
      const token = data.token;
      const meetingTimes = data.meetingTimes || {};
      const userTimezone = data.timezone || 'Asia/Seoul';
      const lastSent = data.lastSent || {};  // { morning: ISO, midday: ISO, evening: ISO }

      // 사용자 시간대 기준으로 현재 시각 (HH:MM)
      const userNow = new Intl.DateTimeFormat('en-US', {
        timeZone: userTimezone,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(now);
      let [userHour, userMin] = userNow.split(':').map(Number);
      if (userHour === 24) userHour = 0;

      const userMinutesNow = userHour * 60 + userMin;
      console.log(`사용자 ${token.substring(0, 10)}... 현재=${userNow}, 약속=${JSON.stringify(meetingTimes)}`);

      // 어떤 세션이 지금인지 점검
      // cron이 1분 단위로 도니까 — 정확히 그 시간일 때 한 번만 보냄
      let sessionToSend = null;
      for (const [session, time] of Object.entries(meetingTimes)) {
        if (!time) continue;
        const [h, m] = time.split(':').map(Number);
        const sessionMinutes = h * 60 + m;
        // 정확히 같은 분(分)이면 그 세션
        if (sessionMinutes === userMinutesNow) {
          sessionToSend = session;
          break;
        }
      }

      if (!sessionToSend) {
        console.log(`  → 푸시 건너뜀 (지금 시각 약속 시간 아님)`);
        return;
      }

      // 같은 세션을 옛에 보낸 적 있으면 — 22시간 안이면 또 안 보냄
      // (하루에 한 번씩만 같은 세션 푸시 가도록)
      const lastSentForSession = lastSent[sessionToSend];
      if (lastSentForSession) {
        const lastTime = new Date(lastSentForSession).getTime();
        const hoursAgo = (now.getTime() - lastTime) / (1000 * 60 * 60);
        if (hoursAgo < 22) {
          console.log(`  → ${sessionToSend} 세션 푸시 건너뜀 (옛에 ${hoursAgo.toFixed(1)}시간 전에 보냄)`);
          return;
        }
      }

      console.log(`  → ${sessionToSend} 세션 푸시 보냄`);

      // 푸시 보내기
      // 짚어둘 자리: notification 자리는 빼고 data로만 보냄.
      // notification이 들어 있으면 — 브라우저가 자동으로 알림 한 번 + 우리 SW가 또 한 번 짜서
      // 알림이 두 번 떠는 짚음이 있어요. 우리 SW가 알아서 처리하니까 data만 보냄.
      const msg = pickMessage(sessionToSend);
      try {
        await messaging.send({
          token: token,
          data: {
            sessionType: sessionToSend,
            title: msg.title,
            body: msg.body,
          },
          webpush: {
            fcmOptions: {
              link: 'https://hanabokdna2026-dot.github.io/firststep/',
            },
          },
        });
        sentCount++;

        // 마지막 보낸 시간 저장 (혹시 짜임으로 두 번 도는 자리 짚어둠)
        await docSnap.ref.update({
          [`lastSent.${sessionToSend}`]: now.toISOString(),
        });
      } catch (err) {
        // 토큰 무효 — 사용자가 알림 끄거나 앱 지움
        if (err.code === 'messaging/registration-token-not-registered'
          || err.code === 'messaging/invalid-registration-token') {
          await docSnap.ref.delete();
          invalidCount++;
        } else {
          console.error('푸시 보내기 실패:', err);
        }
      }
    });

    await Promise.all(promises);
    console.log(`푸시 ${sentCount}개 보냄, 무효 토큰 ${invalidCount}개 정리`);
  }
);
