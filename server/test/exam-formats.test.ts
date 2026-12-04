import assert from 'node:assert/strict';
import test from 'node:test';
import { Types } from 'mongoose';
import { QuestionFormatModel, ExamModel } from '../src/models/index.js';
import { questionFormats } from '../src/seeds/common.seed.js';
import { parseExamPayload, serializeExams } from '../src/services/exam.service.js';
import { assertQuestionLayout } from '../src/models/validation/question-layout.js';
import { QUESTION_FORMATS } from '../../lib/exam-model.mjs';

test('every frontend format has a matching seed and survives API/model serialization', async context => {
  const formats = questionFormats.map(({ code, version = 1, ...config }) => new QuestionFormatModel({ code, version, name: code, config }));
  context.mock.method(QuestionFormatModel, 'findOne', (filter: Record<string, unknown>) => ({ sort: async () => formats.find(f => f.code === filter.code && (filter.version === undefined || f.version === filter.version) && f.config.allowedSkills.includes(filter['config.allowedSkills'] as never)) ?? null }));
  context.mock.method(QuestionFormatModel, 'find', async () => formats);
  for (const frontend of QUESTION_FORMATS) {
    const seed = formats.find(format => format.code === frontend.code);
    assert.ok(seed, `Missing seed for ${frontend.code}`);
    assert.equal(seed.config.answerType, frontend.type);
    for (const skill of frontend.skills) {
      assert.ok(seed.config.allowedSkills.some(allowed => allowed.toLowerCase() === skill), `${frontend.code}: ${skill}`);
      const choices = [{ id: 'a', label: 'A', text: 'Alpha' }, { id: 'b', label: 'B', text: 'Beta' }];
      const group = { _id: 'group1', formatCode: frontend.code, type: frontend.type, instructions: 'Answer the question.', options: seed.config.options.length ? [] : choices,
        questions: [{ _id: 'question1', numbers: frontend.type === 'MULTIPLE_CHOICE' ? [1, 2] : [1], content: { text: 'Question' }, options: [], ...(frontend.type === 'MULTIPLE_CHOICE' ? { requiredSelections: 2 } : {}) }] };
      const payload = { title: 'Format contract', status: 'PUBLISHED', [skill]: skill === 'reading' ? { passages: [{ _id: 'passage1', number: 1, content: { text: 'Passage' }, questionGroups: [group] }] } : { parts: [{ _id: 'part1', number: 1, questionGroups: [group] }] } };
      const parsed = await parseExamPayload(payload);
      const document = new ExamModel({ ...parsed, formatId: new Types.ObjectId() });
      await document.validate();
      const [serialized] = await serializeExams([document]);
      const sections = skill === 'reading' ? (serialized!.reading as any).passages : (serialized!.listening as any).parts;
      const restored = sections[0].questionGroups[0];
      assert.equal(restored.formatCode, frontend.code);
      assert.equal(restored.formatVersion, seed.version);
      assert.equal(restored.type, frontend.type);
      const roundTrip = await parseExamPayload(serialized);
      const parsedGroup = skill === 'reading' ? roundTrip.reading!.passages[0]!.questionGroups[0]! : roundTrip.listening!.parts[0]!.questionGroups[0]!;
      assert.equal(parsedGroup.formatId.toString(), seed._id.toString());
    }
  }
  await assert.rejects(parseExamPayload({ title: 'Invalid', reading: { passages: [{ _id: 'p', number: 1, questionGroups: [{ _id: 'g', type: 'TEXT', formatCode: 'FORM_COMPLETION', questions: [] }] }] } }), /No FORM_COMPLETION/);
  await assert.rejects(parseExamPayload({ title: 'Invalid', writing: { task1: { _id: 'w', taskType: 'OPINION' } } }), /Invalid task1/);
});

test('legacy answer types still resolve and incompatible formats fail', async context => {
  const format = new QuestionFormatModel({ code: 'SHORT_ANSWER', name: 'Short answer', config: { answerType: 'TEXT', allowedSkills: ['READING'] } });
  context.mock.method(QuestionFormatModel, 'findOne', () => ({ sort: async () => format }));
  const payload = { title: 'Legacy', reading: { passages: [{ _id: 'p', number: 1, questionGroups: [{ _id: 'g', type: 'TEXT', questions: [{ _id: 'q', numbers: [1] }] }] }] } };
  const parsed = await parseExamPayload(payload);
  assert.equal(parsed.reading!.passages[0]!.questionGroups[0]!.formatId.toString(), format._id.toString());
  payload.reading.passages[0]!.questionGroups[0]!.type = 'SINGLE_CHOICE';
  await assert.rejects(parseExamPayload(payload), /do not match/);
});

test('structured layouts reject lost, duplicate or unknown slots and invalid diagram labels', () => {
  const group = { content: { imageUrls: ['/diagram.png'] }, questions: [{ _id: 'q1', numbers: [1] }, { _id: 'q2', numbers: [2] }], layout: 'TABLE', template: 'Name | Answer\nOne | [1]\nTwo | [2]' };
  assert.doesNotThrow(() => assertQuestionLayout(group, 'TEXT'));
  assert.throws(() => assertQuestionLayout({ ...group, template: '[1] [1]' }), /exactly once/);
  assert.throws(() => assertQuestionLayout({ ...group, template: '[1] [3]' }), /exactly once/);
  assert.throws(() => assertQuestionLayout(group, 'MULTIPLE_CHOICE'), /one answer/);
  const diagram = { ...group, layout: 'DIAGRAM', labelPositions: [{ questionId: 'q1', x: 20, y: 30 }, { questionId: 'q2', x: 70, y: 80 }] };
  assert.doesNotThrow(() => assertQuestionLayout(diagram));
  assert.throws(() => assertQuestionLayout({ ...diagram, content: { imageUrls: [] } }), /image/);
  assert.throws(() => assertQuestionLayout({ ...diagram, labelPositions: [{ questionId: 'q1', x: 101, y: 0 }] }), /position/);
});

test('formatted text survives API parsing and model serialization without a schema migration', async context => {
  const format = new QuestionFormatModel({ code: 'NOTE_COMPLETION', name: 'Note completion', config: { answerType: 'TEXT', allowedSkills: ['READING'] } });
  context.mock.method(QuestionFormatModel, 'findOne', () => ({ sort: async () => format }));
  context.mock.method(QuestionFormatModel, 'find', async () => [format]);
  const passageText = '::rich-v1::\\n# Heading\\n**Passage content**'.replaceAll('\\n','\n');
  const instructions = '::rich-v1::\\n**Choose one word.**'.replaceAll('\\n','\n');
  const template = '::rich-v1::\\n:center: # Notes\\n- **Answer [1]**'.replaceAll('\\n','\n');
  const parsed = await parseExamPayload({ title: 'Formatted notes', status:'PUBLISHED', reading:{ passages:[{_id:'p',number:1,content:{text:passageText},questionGroups:[{_id:'g',formatCode:'NOTE_COMPLETION',type:'TEXT',layout:'INLINE',instructions,template,questions:[{_id:'q',numbers:[1]}]}]}] } });
  const document = new ExamModel({...parsed,formatId:new Types.ObjectId()});
  await document.validate();
  const [serialized] = await serializeExams([document]);
  const passage = (serialized!.reading as any).passages[0];
  assert.equal(passage.content.text,passageText);
  assert.equal(passage.questionGroups[0].template,template);
  assert.equal(passage.questionGroups[0].instructions,instructions);
  assert.equal(passage.questionGroups[0].questions[0]._id,'q');
});
