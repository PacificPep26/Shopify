// shortcut: bộ nhớ trong một tiến trình; khi chạy nhiều bản (nhiều instance) thì đổi sang Redis.
export function rateLimit(max, windowMs) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (now - v[v.length - 1] > windowMs) hits.delete(k); }, windowMs).unref();
  return (q, s, n) => {
    const now = Date.now();
    const h = (hits.get(q.ip) || []).filter((t) => now - t < windowMs);
    if (h.length >= max) { s.set('Retry-After', String(Math.ceil((h[0] + windowMs - now) / 1000))); return s.status(429).json({ error: 'quá nhiều yêu cầu, thử lại sau' }); }
    h.push(now); hits.set(q.ip, h); n();
  };
}
