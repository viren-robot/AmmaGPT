/**
 * Google sign-in is turned on once its settings exist:
 * AUTH_GOOGLE_ID (OAuth client ID), AUTH_GOOGLE_SECRET (client secret) and AUTH_SECRET (cookie signing key).
 */
export const authEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET && process.env.AUTH_SECRET);

/** Sign-in with a mobile number (SMS code via Google Firebase) is offered once the Firebase web-app settings exist. */
export const phoneSignInEnabled = authEnabled && Boolean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID && process.env.NEXT_PUBLIC_FIREBASE_API_KEY);
