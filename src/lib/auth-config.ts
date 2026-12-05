/**
 * Google sign-in is turned on once its settings exist:
 * AUTH_GOOGLE_ID (OAuth client ID), AUTH_GOOGLE_SECRET (client secret) and AUTH_SECRET (cookie signing key).
 */
export const authEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET && process.env.AUTH_SECRET);
