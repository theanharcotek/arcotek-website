const FAKE = new URL('./node-test-gia.mjs', import.meta.url).href;
export async function resolve(spec, ctx, next) { if (spec === 'node:test' || spec === 'test') return { url: FAKE, shortCircuit: true }; return next(spec, ctx); }
