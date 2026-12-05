// OrbSlingers Cloud Functions — admin broadcast push notifications.
// Deploy: firebase deploy --only functions (see README → Firebase checklist).

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

initializeApp();

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'kartunisasional@gmail.com';

function isAdmin(request) {
  const t = request.auth?.token;
  return !!t && (t.admin === true || t.email === ADMIN_EMAIL);
}

exports.sendBroadcast = onCall(async (request) => {
  if (!isAdmin(request)) {
    throw new HttpsError('permission-denied', 'Admin only');
  }
  const { title, body, url } = request.data ?? {};
  if (typeof title !== 'string' || !title.trim() || typeof body !== 'string' || !body.trim()) {
    throw new HttpsError('invalid-argument', 'title and body are required');
  }
  const cleanUrl = typeof url === 'string' ? url.slice(0, 500) : '';

  const db = getFirestore();
  const followsSnap = await db.collection('follows').get();
  const followerIds = followsSnap.docs.map((d) => d.id);

  // In-app notifications for every follower (works even without push tokens).
  const batch = db.batch();
  followerIds.forEach((uid, i) => {
    batch.set(db.collection('notifications').doc(), {
      userId: uid,
      title: title.trim().slice(0, 120),
      body: body.trim().slice(0, 500),
      url: cleanUrl,
      read: false,
      createdAt: FieldValue.serverTimestamp(),
    });
  });
  await batch.commit();

  // Web Push via FCM for followers who granted notification permission.
  const tokens = [];
  for (let i = 0; i < followerIds.length; i += 300) {
    const chunk = followerIds.slice(i, i + 300);
    const docs = await db.getAll(...chunk.map((id) => db.collection('users').doc(id)));
    docs.forEach((u) => {
      if (u.exists) {
        (u.data().fcmTokens || []).forEach((tok) => tokens.push(tok));
      }
    });
  }

  let sent = 0, failed = 0;
  if (tokens.length > 0) {
    const messaging = getMessaging();
    const res = await messaging.sendEachForMulticast({
      tokens,
      notification: { title: title.trim(), body: body.trim() },
      data: { url: cleanUrl },
      webpush: { fcmOptions: { link: cleanUrl ? `https://orbslingers.github.io${cleanUrl}` : 'https://orbslingers.github.io' } },
    });
    sent = res.successCount;
    failed = res.failureCount;
  }

  return { followers: followerIds.length, tokens: tokens.length, sent, failed };
});
