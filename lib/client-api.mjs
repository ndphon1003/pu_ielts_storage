export class ApiError extends Error {
  constructor(message, status) { super(message); this.name = 'ApiError'; this.status = status; }
}
export function teacherToken() {
  try { return sessionStorage.getItem('ielts-jwt') ?? localStorage.getItem('ielts-jwt'); } catch { return null; }
}
export function clearTeacherToken() {
  try { localStorage.removeItem('ielts-jwt'); sessionStorage.removeItem('ielts-jwt'); } catch {}
}
export async function request(path, { token, method = 'GET', body, signal } = {}) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch('/api/v1' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store', signal });
  if (response.status === 204) return null;
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(typeof result?.error === 'string' ? result.error : 'Request failed. Please try again.', response.status);
  if (result === null) throw new ApiError('Invalid server response', response.status);
  return result;
}
export function teacherRequest(path, options = {}) {
  const token = teacherToken();
  if (!token) return Promise.reject(new ApiError('Authentication required', 401));
  return request(path, { ...options, token });
}
