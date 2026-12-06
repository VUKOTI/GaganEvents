// Vercel Function: every /api/* request is routed here (see vercel.json) and
// handled by the Express app in server/src. Local development uses
// `npm run dev:all` instead, which runs the same app as a normal server.
export { default } from "../server/src/serverless.js";
