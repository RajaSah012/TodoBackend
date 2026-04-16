let admin = null;
let firebaseApp = null;
let firebaseReady = false;

function normalizePrivateKey(value) {
  if (!value) {
    return null;
  }

  return value.replace(/\\n/g, "\n");
}

function initializeFirebase() {
  if (firebaseApp) {
    return firebaseReady;
  }

  try {
    admin = require("firebase-admin");
  } catch (error) {
    console.warn(
      "firebase-admin is not installed. Overdue push notifications are disabled."
    );
    return false;
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);

  if (!projectId || !clientEmail || !privateKey) {
    console.warn(
      "Firebase Admin is not configured. Overdue push notifications are disabled."
    );
    return false;
  }

  firebaseApp = admin.initializeApp({
    credential: admin.credential.cert({
      projectId,
      clientEmail,
      privateKey,
    }),
  });

  firebaseReady = true;
  console.log("Firebase Admin initialized");
  return true;
}

function isFirebaseReady() {
  return firebaseReady;
}

async function sendOverdueNotification({ token, title, body, todoId }) {
  if (!firebaseReady) {
    return {
      success: false,
      skipped: true,
      reason: "firebase_not_configured",
    };
  }

  if (!token) {
    return {
      success: false,
      skipped: true,
      reason: "missing_notification_token",
    };
  }

  await admin.messaging().send({
    token,
    notification: {
      title,
      body,
    },
    data: {
      type: "todo_overdue",
      todoId: String(todoId),
    },
    android: {
      priority: "high",
    },
    apns: {
      payload: {
        aps: {
          sound: "default",
        },
      },
    },
  });

  return { success: true };
}

module.exports = {
  initializeFirebase,
  isFirebaseReady,
  sendOverdueNotification,
};
