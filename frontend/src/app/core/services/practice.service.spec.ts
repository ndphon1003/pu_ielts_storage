import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { ApiPracticeService } from './api-practice.service';
import { PracticeService } from './practice.service';
import { SessionTokenService } from './session-token.service';
import { GuestSessionService } from './guest-session.service';
import { emptyExam, enableSkill } from '../../features/exam-editor/exam-factory';
import { Attempt, emptyAnswers, emptyGrading } from '../models/practice';
import { appConfigValues } from '../config/app-config';

describe('Teacher links and guest session requests', () => {
  let data: ApiPracticeService;
  let http: HttpTestingController;
  let tokens: SessionTokenService;
  const base = appConfigValues.apiBaseUrl;
  const exam = emptyExam();
  exam._id = 'a'.repeat(24);
  exam.title = 'Writing';
  enableSkill(exam, 'writing');
  const attempt: Attempt = {
    _id: 'b'.repeat(24),
    examId: exam._id,
    status: 'IN_PROGRESS',
    learner: { fullName: 'Minh Nguyen', email: 'minh@example.test', phone: '', className: '' },
    invitedAt: new Date().toISOString(),
    revokedAt: null,
    startedAt: new Date().toISOString(),
    submittedAt: null,
    lastSavedAt: new Date().toISOString(),
    elapsedSeconds: 0,
    answers: emptyAnswers(),
    grading: emptyGrading(),
  };
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        ApiPracticeService,
        { provide: PracticeService, useExisting: ApiPracticeService },
      ],
    });
    data = TestBed.inject(ApiPracticeService);
    http = TestBed.inject(HttpTestingController);
    tokens = TestBed.inject(SessionTokenService);
  });
  afterEach(() => {
    http.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('starts with no demo data and exports an invitation using only teacher credentials', async () => {
    expect(data.exams()).toEqual([]);
    expect(data.attempts()).toEqual([]);
    tokens.set('teacher-token', false);
    const pending = data.createInvitation(exam._id);
    const req = http.expectOne(base + '/exams/' + exam._id + '/invitations');
    expect(req.request.headers.get('Authorization')).toBe('Bearer teacher-token');
    req.flush({ token: 'invitation', attempt: { ...attempt, status: 'INVITED', learner: null } });
    expect((await pending).token).toBe('invitation');
    expect(data.attempts()[0].learner).toBeNull();
  });

  it('saves a learner answer with its own session credential even when a teacher is logged in', async () => {
    tokens.set('teacher-token', false);
    tokens.setGuestToken(attempt._id, 'guest.first');
    const answers = emptyAnswers();
    answers.writing['task'] = { text: 'My answer' };
    const pending = data.saveProgress(attempt._id, answers, 12);
    const req = http.expectOne(base + '/attempts/' + attempt._id + '/progress');
    expect(req.request.headers.get('Authorization')).toBe('Bearer guest.first');
    expect(req.request.body).toEqual({ answers, elapsedSeconds: 12 });
    req.flush({ attempt: { ...attempt, answers, elapsedSeconds: 12 } });
    await pending;
    expect(data.attempts()[0].answers.writing['task'].text).toBe('My answer');
    tokens.clear();
    expect(tokens.guestToken(attempt._id)).toBe('guest.first');
  });

  it('reuses its claim key after a failed start request and restores the returned session', async () => {
    const guest = TestBed.inject(GuestSessionService);
    const raw = 'x'.repeat(43);
    const first = guest.begin(raw, attempt.learner!);
    const firstReq = http.expectOne(base + '/invitations/' + raw + '/start');
    const key = firstReq.request.body.clientKey;
    const failure = expect(first).rejects.toThrow('Temporary issue');
    firstReq.flush({ error: 'Temporary issue' }, { status: 500, statusText: 'Error' });
    await failure;
    const retry = guest.begin(raw, attempt.learner!);
    const retryReq = http.expectOne(base + '/invitations/' + raw + '/start');
    expect(retryReq.request.body.clientKey).toBe(key);
    retryReq.flush({ accessToken: 'guest.returned', attempt });
    await Promise.resolve();
    await Promise.resolve();
    const session = http.expectOne(base + '/attempts/' + attempt._id);
    expect(session.request.headers.get('Authorization')).toBe('Bearer guest.returned');
    session.flush({ attempt });
    await Promise.resolve();
    await Promise.resolve();
    http.expectOne(base + '/exams/' + exam._id).flush({ exam });
    await retry;
    expect(data.attempts()[0]._id).toBe(attempt._id);
    expect(tokens.guestToken(attempt._id)).toBe('guest.returned');
  });

  it('does not load another session when its own credential is rejected', async () => {
    const guest = TestBed.inject(GuestSessionService);
    tokens.setGuestToken(attempt._id, 'guest.revoked');
    const pending = guest.restore(attempt._id);
    http
      .expectOne(base + '/attempts/' + attempt._id)
      .flush({ error: 'Revoked' }, { status: 401, statusText: 'Unauthorized' });
    expect(await pending).toBe(false);
    expect(data.attempts()).toEqual([]);
  });
});
