const FAKE = new URL('./firebase-admin-gia-lap.mjs', import.meta.url).href;
export async function resolve(spec, ctx, next) {
  if (spec === 'firebase-admin/app' || spec === 'firebase-admin/firestore') return { url: FAKE, shortCircuit: true };
  return next(spec, ctx);
}
