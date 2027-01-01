const FAKE = new URL('./firebase-admin-gia-lap.mjs', import.meta.url).href;
export async function resolve(spec, ctx, next) {
  // GIA_LAP_CHI_FIRESTORE=1: chỉ giả lập Firestore, giữ firebase-admin/app + auth THẬT (dùng với Auth Emulator thật của firebase-tools)
  if (spec === 'firebase-admin/firestore' || (spec === 'firebase-admin/app' && !process.env.GIA_LAP_CHI_FIRESTORE)) return { url: FAKE, shortCircuit: true };
  return next(spec, ctx);
}
