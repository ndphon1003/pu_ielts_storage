import test from 'node:test';
import assert from 'node:assert/strict';
import { isApiPath, isNextPath, isLegacyPage, teacherReturnPath } from './routing.mjs';
test('API routing matches only the complete prefix', () => {
  assert.equal(isApiPath('/api/v1'), true);
  assert.equal(isApiPath('/api/v1/media/file.mp4'), true);
  assert.equal(isApiPath('/api/v10'), false);
  assert.equal(isApiPath('/api/v1-other'), false);
});
test('Next and legacy page routes do not overlap', () => {
  for (const path of ['/', '/login', '/login/', '/teacher', '/teacher/dashboard', '/teacher/exams', '/teacher/attempts/', '/join/token', '/session-unavailable', '/_next/static/chunk.js']) {
    assert.equal(isNextPath(path), true); assert.equal(isLegacyPage(path), false);
  }
  for (const path of ['/teacher/exams/new', '/teacher/exams/abc/edit', '/teacher/exams/abc/preview', '/teacher/attempts/abc', '/session/id', '/session/id/results']) {
    assert.equal(isLegacyPage(path), true); assert.equal(isNextPath(path), false);
  }
  for (const path of ['/api/v1/auth/login', '/images/test.svg', '/teacherish', '/session/id/other']) assert.equal(isLegacyPage(path), false);
});
test('teacher redirect remains within the same origin and teacher route', () => {
  const origin = 'https://example.test';
  assert.equal(teacherReturnPath('/teacher/exams?id=1#details', origin), '/teacher/exams?id=1#details');
  for (const path of [null, 'https://evil.test', '//evil.test', '/teacher/../login', '/teacher/%2e%2e/login', '/teacherish/a', '/join/token']) assert.equal(teacherReturnPath(path, origin), '/teacher/dashboard');
});
