const PARAM = /^:([A-Za-z_][A-Za-z0-9_]*)$/;
const STATIC = /^[A-Za-z0-9\-_.~]+$/;

export function normalizePath(path) {
  if (path.length > 1 && path.endsWith('/')) return path.replace(/\/+$/, '') || '/';
  return path;
}

function splitSegments(path) {
  return normalizePath(path).split('/').filter(Boolean);
}

// returns null if valid, otherwise the error message
export function validatePattern(pattern) {
  if (!pattern.startsWith('/')) return 'Path must start with "/"';
  if (pattern.length > 200) return 'Path must be at most 200 characters';
  if (/\/\//.test(pattern)) return 'Path must not contain empty segments ("//")';

  const seen = new Set();
  for (const segment of splitSegments(pattern)) {
    const param = segment.match(PARAM);
    if (param) {
      if (seen.has(param[1])) return `Parameter ":${param[1]}" is used twice`;
      seen.add(param[1]);
    } else if (!STATIC.test(segment)) {
      return `Invalid path segment "${segment}". Use letters, numbers, - _ . ~ or :param`;
    }
  }
  return null;
}

// '/orders/:id' + '/orders/42' -> { id: '42' }, null if no match
export function matchPattern(pattern, requestPath) {
  const patternSegments = splitSegments(pattern);
  const pathSegments = splitSegments(requestPath);
  if (patternSegments.length !== pathSegments.length) return null;

  const params = {};
  for (let i = 0; i < patternSegments.length; i += 1) {
    const param = patternSegments[i].match(PARAM);
    let value;
    try {
      value = decodeURIComponent(pathSegments[i]);
    } catch {
      return null;
    }
    if (param) params[param[1]] = value;
    else if (patternSegments[i] !== value) return null;
  }
  return params;
}

// static segment beats :param at the first position where two patterns differ
// e.g. /users/me wins over /users/:id
function compareSpecificity(a, b) {
  const sa = splitSegments(a);
  const sb = splitSegments(b);
  for (let i = 0; i < sa.length; i += 1) {
    const aIsParam = sa[i].startsWith(':');
    const bIsParam = sb[i].startsWith(':');
    if (aIsParam !== bIsParam) return aIsParam ? 1 : -1;
  }
  return 0;
}

export function findBestMatch(endpoints, requestPath) {
  const candidates = [];
  for (const endpoint of endpoints) {
    const params = matchPattern(endpoint.path, requestPath);
    if (params) candidates.push({ endpoint, params });
  }
  candidates.sort((x, y) => compareSpecificity(x.endpoint.path, y.endpoint.path));
  return candidates[0] ?? null;
}

// /orders/:id and /orders/:orderId match the same requests -> same shape
export function patternShape(pattern) {
  return splitSegments(pattern)
    .map((segment) => (segment.startsWith(':') ? ':' : segment))
    .join('/');
}
