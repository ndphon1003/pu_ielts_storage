import { content, examSections, QuestionGroup } from './practice';
import { effectiveQuestions, QUESTION_FORMATS, presetOptions } from './question-formats';
import { emptyExam, enableSkill, renumber, syncTemplateQuestions } from '../../features/exam-editor/exam-factory';
import { examValidationError } from './exam-validation';

describe('IELTS question formats', () => {
  it('keeps shared matching choices current after editing and permits reuse across questions', () => {
    const group: QuestionGroup = {
      _id: 'g',
      type: 'SINGLE_CHOICE',
      formatCode: 'MATCHING_HEADINGS',
      instructions: '',
      content: content(),
      options: [
        { id: 'a', label: 'i', text: 'Old heading' },
        { id: 'b', label: 'ii', text: 'Second heading' },
      ],
      questions: [1, 2].map((n) => ({
        _id: `q${n}`,
        numbers: [n],
        type: 'SINGLE_CHOICE',
        content: content('Paragraph'),
        options: [],
      })),
    };
    group.options![0].text = 'Updated heading';
    expect(effectiveQuestions(group).map((q) => q.options[0].text)).toEqual([
      'Updated heading',
      'Updated heading',
    ]);
  });

  it('provides fixed True/False and Yes/No presets and filters Listening-only formats', () => {
    const group: QuestionGroup = {
      _id: 'g',
      type: 'SINGLE_CHOICE',
      formatCode: 'TRUE_FALSE_NOT_GIVEN',
      instructions: '',
      content: content(),
      questions: [],
    };
    expect(presetOptions(group).map((o) => o.id)).toEqual(['true', 'false', 'not_given']);
    group.formatCode = 'YES_NO_NOT_GIVEN';
    expect(presetOptions(group).map((o) => o.id)).toEqual(['yes', 'no', 'not_given']);
    expect(QUESTION_FORMATS.find((f) => f.code === 'SUMMARY_COMPLETION')!.skills).toContain(
      'listening',
    );
    expect(QUESTION_FORMATS.find((f) => f.code === 'PLAN_LABELING_TEXT')!.skills).toEqual([
      'listening',
    ]);
  });

  it('renumbers answer gaps together with questions when another group is inserted', () => {
    const exam = emptyExam();
    enableSkill(exam, 'reading');
    const passage = exam.reading!.passages[0];
    const group = passage.questionGroups[0];
    group.layout = 'INLINE';
    group.template = 'The answer is [1].';
    const other = structuredClone(group);
    other._id = 'other';
    other.questions[0]._id = 'other-q';
    other.template = '';
    passage.questionGroups.unshift(other);
    renumber(exam);
    expect(group.template).toBe('The answer is [2].');
    expect(group.questions[0].numbers).toEqual([2]);
  });

  it('creates table questions from pasted gaps and preserves existing question identities', () => {
    const exam = emptyExam();
    enableSkill(exam, 'reading');
    const [passage, next] = exam.reading!.passages;
    const group = passage.questionGroups[0];
    group.layout = 'TABLE';
    group.formatCode = 'TABLE_COMPLETION';
    const original = group.questions[0]._id;
    group.template = 'Name | Date\nCelluloid | [1]\n[2] | [3]';
    expect(syncTemplateQuestions(exam, group)).toBe('synced');
    expect(group.questions.map((q) => q.numbers[0])).toEqual([1, 2, 3]);
    expect(group.questions[0]._id).toBe(original);
    expect(next.questionGroups[0].questions[0].numbers).toEqual([4]);
    const ids = group.questions.map((q) => q._id);
    expect(syncTemplateQuestions(exam, group)).toBe('synced');
    expect(group.questions.map((q) => q._id)).toEqual(ids);
    group.template = 'Name | [1] | [1]';
    expect(syncTemplateQuestions(exam, group, true)).toBe('invalid');
    expect(group.questions.map((q) => q._id)).toEqual(ids);
    group.template = 'Name | [1] | [2]';
    expect(syncTemplateQuestions(exam, group)).toBe('pending');
    group.questions[2].content.text = 'Authored prompt';
    expect(syncTemplateQuestions(exam, group, true)).toBe('protected');
    group.questions[2].content.text = '';
    expect(syncTemplateQuestions(exam, group, true)).toBe('synced');
    expect(group.questions.map((q) => q._id)).toEqual(ids.slice(0, 2));
    expect(next.questionGroups[0].questions[0].numbers).toEqual([3]);
  });

  it('uses global numbering within a skill for later groups', () => {
    const exam = emptyExam();
    enableSkill(exam, 'listening');
    const group = exam.listening!.parts[1].questionGroups[0];
    group.layout = 'INLINE';
    group.formatCode = 'NOTE_COMPLETION';
    group.template = 'Name [2], address [3]';
    expect(syncTemplateQuestions(exam, group)).toBe('synced');
    expect(group.questions.map((q) => q.numbers[0])).toEqual([2, 3]);
    expect(exam.listening!.parts[2].questionGroups[0].questions[0].numbers).toEqual([4]);
  });

  it('validates all template slots before publishing and maps the Part 2 recording timer', () => {
    const exam = emptyExam();
    exam.title = 'Practice';
    enableSkill(exam, 'reading');
    enableSkill(exam, 'speaking');
    exam.reading!.passages.splice(1);
    const passage = exam.reading!.passages[0];
    passage.content.text = 'Passage';
    const group = passage.questionGroups[0];
    group.layout = 'INLINE';
    group.template = 'Missing [99]';
    expect(examValidationError(exam)).toContain('each question number');
    group.template = 'Answer [1]';
    const cue = examSections(exam).find((s) => s.skill === 'speaking' && s.title === 'Part 2')!
      .questions[0];
    expect(cue.preparationSeconds).toBe(60);
    expect(cue.recordingLimitSeconds).toBe(120);
  });
});
