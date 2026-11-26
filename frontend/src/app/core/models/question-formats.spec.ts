import { content, examSections, QuestionGroup } from './practice';
import { effectiveQuestions, QUESTION_FORMATS, presetOptions } from './question-formats';
import { emptyExam, enableSkill, renumber } from '../../features/exam-editor/exam-factory';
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
