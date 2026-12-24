// Failed login attempts, counted in memory. They reset when the server restarts,
// and on a serverless platform each cold start, which is an acceptable tradeoff here.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_SCOPE_AND_ADDRESS = 5; // one login type from one address
const MAX_PER_ADDRESS = 20; // any login type from one address

const failures = new Map();

const current = (key) => {
  const entry = failures.get(key);
  if (entry && Date.now() - entry.since > WINDOW_MS) failures.delete(key);
  return failures.get(key);
};

const keys = (req, scope) => [`${req.ip}|${scope}`, req.ip];

export function isLoginBlocked(req, scope) {
  const [perScope, perAddress] = keys(req, scope);
  return (
    (current(perScope)?.count || 0) >= MAX_PER_SCOPE_AND_ADDRESS ||
    (current(perAddress)?.count || 0) >= MAX_PER_ADDRESS
  );
}

export function recordLoginFailure(req, scope) {
  for (const key of keys(req, scope)) {
    const entry = current(key) || { count: 0, since: Date.now() };
    entry.count += 1;
    failures.set(key, entry);
  }
}

export function clearLoginFailures(req, scope) {
  failures.delete(keys(req, scope)[0]);
}
