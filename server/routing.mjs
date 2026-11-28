export function isApiPath(path, prefix = '/api/v1') {
  return path === prefix || path.startsWith(prefix + '/');
}

export function isNextPath(path) {
  return path === '/' || path === '/login' || path === '/login/' || path === '/_next' || path.startsWith('/_next/');
}

export function isLegacyPage(path) {
  return /^\/(?:teacher(?:\/.*)?|join\/[^/]+\/?|session\/[^/]+(?:\/results)?\/?|session-unavailable\/?)$/.test(path);
}

export function teacherReturnPath(requested, origin) {
  const fallback = '/teacher/dashboard';
  if (typeof requested !== 'string' || !requested.startsWith('/teacher/')) return fallback;
  try {
    const target = new URL(requested, origin);
    if (target.origin !== origin || !target.pathname.startsWith('/teacher/')) return fallback;
    return target.pathname + target.search + target.hash;
  } catch {
    return fallback;
  }
}
