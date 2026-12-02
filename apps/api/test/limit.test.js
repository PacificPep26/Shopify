import test from 'node:test';
import assert from 'node:assert';
import { rateLimit } from '../src/limit.js';

test('rateLimit chặn sau khi quá ngưỡng và trả Retry-After', () => {
  const lim = rateLimit(2, 60_000); const res = () => { const r = { headers: {}, set(k, v) { r.headers[k] = v; return r; }, status(c) { r.code = c; return r; }, json(b) { r.body = b; return r; } }; return r; };
  let passed = 0; const next = () => passed++;
  for (let i = 0; i < 3; i++) lim({ ip: '1.1.1.1' }, res(), next);
  assert.equal(passed, 2);
  const r = res(); lim({ ip: '1.1.1.1' }, r, next);
  assert.equal(r.code, 429); assert.ok(Number(r.headers['Retry-After']) > 0);
  lim({ ip: '2.2.2.2' }, res(), next); assert.equal(passed, 3); // IP khác không bị ảnh hưởng
});
