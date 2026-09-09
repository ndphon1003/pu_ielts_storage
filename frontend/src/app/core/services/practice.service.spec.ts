import { TestBed } from '@angular/core/testing';
import { MockPracticeService } from './practice.service';
import { emptyAnswers, emptyGrading } from '../models/practice';

describe('Mock practice workflow', () => {
  let data: MockPracticeService;
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [MockPracticeService] });
    data = TestBed.inject(MockPracticeService);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('resumes one active attempt and preserves answers after reload', async () => {
    const first = await data.startAttempt('exam-2', 'student-1');
    expect((await data.startAttempt('exam-2', 'student-1'))._id).toBe(first._id);
    const answers = emptyAnswers();
    answers.reading['r-1-1'] = { selectedOptionIds: ['TRUE'] };
    await data.saveProgress(first._id, answers, 123);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [MockPracticeService] });
    const restored = TestBed.inject(MockPracticeService)
      .attempts()
      .find((item) => item._id === first._id)!;
    expect(restored.answers).toEqual(answers);
    expect(restored.elapsedSeconds).toBe(123);
  });

  it('locks submitted answers, keeps draft feedback private, and requires scores to release', async () => {
    const attempt = await data.startAttempt('exam-2', 'student-1');
    await data.submitAttempt(attempt._id, emptyAnswers(), 180);
    await expect(data.saveProgress(attempt._id, emptyAnswers(), 190)).rejects.toThrow('no longer');
    const grading = emptyGrading();
    grading.overallFeedback = 'Good effort.';
    await data.saveGrading(attempt._id, grading, false);
    expect(data.attempts().find((item) => item._id === attempt._id)?.grading.releasedAt).toBeNull();
    await expect(data.saveGrading(attempt._id, grading, true)).rejects.toThrow('every skill');
    grading.skillScores.reading = 7;
    await data.saveGrading(attempt._id, grading, true);
    expect(data.attempts().find((item) => item._id === attempt._id)?.status).toBe('GRADED');
    await expect(data.saveGrading(attempt._id, grading, false)).rejects.toThrow('Publish result');
  });

  it('protects historical exam content and rejects publishing an empty skill', async () => {
    await expect(data.deleteExam('exam-1')).rejects.toThrow('student attempts');
    const historical = structuredClone(data.exams()[0]);
    historical.title = 'Changed title';
    await expect(data.saveExam(historical)).rejects.toThrow('Create a copy');
    const empty = {
      ...historical,
      _id: 'empty',
      listening: null,
      reading: null,
      speaking: null,
      writing: { task1: null, task2: null },
    };
    await expect(data.saveExam(empty)).rejects.toThrow('writing');
  });

  it('rolls back in-memory state when browser storage fails', async () => {
    const previous = structuredClone(data.users());
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    await expect(data.saveUser({ ...previous[0], fullName: 'Changed' })).rejects.toThrow(
      'could not be saved',
    );
    expect(data.users()).toEqual(previous);
  });
});
