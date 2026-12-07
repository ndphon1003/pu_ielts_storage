import { ExamFormatModel, QuestionFormatModel } from '../models/common.model.js';
import { ExamModel } from '../models/exam.model.js';
import { assertQuestionLayout, questionLayouts, writingTaskTypes } from '../models/validation/question-layout.js';

type JsonObject = Record<string, unknown>;
const covers = new Set(['mountains', 'forest', 'writing', 'speaking', 'listening']);
const statuses = new Set(['DRAFT', 'PUBLISHED', 'ARCHIVED']);
const groupTypes = new Set(['TEXT', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE']);

function object(value: unknown, name: string): JsonObject {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${name} must be an object`);
  return value as JsonObject;
}
function string(value: unknown, name: string, max = 200_000): string {
  if (typeof value !== 'string' || value.length > max) throw new Error(`${name} must be a string of at most ${max} characters`);
  return value;
}
function id(value: unknown, name: string): string {
  const result = string(value, name, 128);
  if (!/^[a-zA-Z0-9_-]+$/.test(result)) throw new Error(`${name} is invalid`);
  return result;
}
function array(value: unknown, name: string, max = 100): unknown[] {
  if (!Array.isArray(value) || value.length > max) throw new Error(`${name} must be an array with at most ${max} items`);
  return value;
}
function urls(value: unknown, name: string): string[] {
  return array(value ?? [], name, 30).map((item, index) => string(item, `${name}[${index}]`, 2048));
}
function content(value: unknown, name: string) {
  const input = object(value ?? {}, name);
  return {
    text: string(input.text ?? '', `${name}.text`),
    imageUrls: urls(input.imageUrls, `${name}.imageUrls`),
    audioUrls: urls(input.audioUrls, `${name}.audioUrls`),
  };
}
function options(value: unknown, name: string) {
  return array(value ?? [], name, 100).map((item, index) => {
    const option = object(item, `${name}[${index}]`);
    return { id: id(option.id, `${name}[${index}].id`), label: string(option.label, `${name}[${index}].label`, 40), text: string(option.text ?? '', `${name}[${index}].text`, 10_000) };
  });
}
function prompts(value: unknown, name: string) {
  return array(value ?? [], name, 100).map((item, index) => {
    const prompt = object(item, `${name}[${index}]`);
    return { _id: id(prompt._id, `${name}[${index}]._id`), content: content(prompt.content, `${name}[${index}].content`) };
  });
}

async function questionGroups(value: unknown, name: string, skill: 'LISTENING' | 'READING', published = false) {
  const formatCodes: Record<string, string> = { TEXT: 'SHORT_ANSWER', SINGLE_CHOICE: 'SINGLE_CHOICE', MULTIPLE_CHOICE: 'MULTIPLE_CHOICE' };
  return Promise.all(array(value ?? [], name, 100).map(async (item, groupIndex) => {
    const group = object(item, `${name}[${groupIndex}]`);
    const legacyType = group.type == null ? undefined : string(group.type, `${name}[${groupIndex}].type`, 30);
    if (legacyType && !groupTypes.has(legacyType)) throw new Error(`${name}[${groupIndex}].type is unsupported`);
    const code = string(group.formatCode ?? formatCodes[legacyType ?? ''], `${name}.formatCode`, 80);
    const version = group.formatVersion;
    if (version !== undefined && (!Number.isInteger(version) || Number(version) < 1)) throw new Error('formatVersion must be a positive integer');
    const format = await QuestionFormatModel.findOne({ code, ...(version === undefined ? {} : { version }), 'config.allowedSkills': skill }).sort({ version: -1 });
    if (!format) throw new Error(`No ${code} question format exists for ${skill.toLowerCase()}. Run db:init to install formats.`);
    const type = format.config.answerType;
    if (!groupTypes.has(type) || (legacyType && type !== legacyType)) throw new Error('Question format and answer type do not match');
    const groupOptions = options(group.options, `${name}.options`);
    const questions = array(group.questions ?? [], `${name}[${groupIndex}].questions`, 100).map((questionValue, questionIndex) => {
      const question = object(questionValue, `${name}[${groupIndex}].questions[${questionIndex}]`);
      const numbers = array(question.numbers, `${name}[${groupIndex}].questions[${questionIndex}].numbers`, 10).map(number => {
        if (!Number.isInteger(number) || Number(number) < 1) throw new Error('Question numbers must be positive integers');
        return Number(number);
      });
      const requiredSelections = question.requiredSelections;
      if (requiredSelections !== undefined && (!Number.isInteger(requiredSelections) || Number(requiredSelections) < 1)) throw new Error('requiredSelections must be a positive integer');
      const questionOptions = options(question.options, `${name}.question.options`);
      const effectiveOptions = questionOptions.length ? questionOptions : groupOptions.length ? groupOptions : format.config.options;
      if (new Set(effectiveOptions.map(o => o.id)).size !== effectiveOptions.length) throw new Error('Choice option IDs must be distinct');
      if (published && type !== 'TEXT' && effectiveOptions.length < 2) throw new Error('Choice questions need at least two distinct options');
      if (published && type === 'MULTIPLE_CHOICE' && (Number(requiredSelections ?? numbers.length) < 2 || Number(requiredSelections ?? numbers.length) > effectiveOptions.length || numbers.length !== Number(requiredSelections ?? numbers.length))) throw new Error('Multiple choice question numbers must match the selection count');
      if (type !== 'MULTIPLE_CHOICE' && numbers.length !== 1) throw new Error('Each text or single-choice question needs one number');
      return {
        _id: id(question._id, `${name}.question._id`), numbers,
        content: content(question.content, `${name}.question.content`),
        options: questionOptions,
        ...(requiredSelections === undefined ? {} : { requiredSelections: Number(requiredSelections) }),
      };
    });
    const layoutValue = string(group.layout ?? 'LIST', `${name}.layout`, 30);
    const layout = questionLayouts.find(layout => layout === layoutValue);
    if (!layout) throw new Error('Invalid question layout');
    const wordLimit = group.wordLimit;
    if (wordLimit != null && (!Number.isInteger(wordLimit) || Number(wordLimit) < 1 || Number(wordLimit) > 100)) throw new Error('wordLimit must be between 1 and 100');
    const labelPositions = array(group.labelPositions ?? [], `${name}.labelPositions`).map(value => {
      const position = object(value, 'labelPosition');
      if (typeof position.x !== 'number' || typeof position.y !== 'number') throw new Error('Label coordinates must be numbers');
      return { questionId: id(position.questionId, 'labelPosition.questionId'), x: position.x, y: position.y };
    });
    const result = {
      _id: id(group._id, `${name}[${groupIndex}]._id`), formatId: format._id,
      instructions: string(group.instructions ?? '', `${name}[${groupIndex}].instructions`, 20_000),
      content: content(group.content, `${name}[${groupIndex}].content`), questions,
      options: groupOptions, layout, template: string(group.template ?? '', `${name}.template`),
      ...(wordLimit == null ? {} : { wordLimit: Number(wordLimit) }), labelPositions,
    };
    // Drafts can keep incomplete diagrams/templates while the teacher authors them.
    return result;
  }));
}

export async function parseExamPayload(value: unknown) {
  const input = object(value, 'exam');
  const title = string(input.title, 'title', 300).trim();
  if (!title) throw new Error('title is required');
  const statusValue = string(input.status ?? 'DRAFT', 'status', 20);
  if (!statuses.has(statusValue)) throw new Error('status is invalid');
  const status = statusValue as 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  const coverValue = string(input.cover ?? 'mountains', 'cover', 30);
  if (!covers.has(coverValue)) throw new Error('cover is invalid');
  const cover = coverValue as 'mountains' | 'forest' | 'writing' | 'speaking' | 'listening';

  const durationMinutes = input.durationMinutes == null ? null : input.durationMinutes;
  if (durationMinutes !== null && (typeof durationMinutes !== 'number' || !Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 600)) throw new Error('Time limit must be 1–600 whole minutes');
  const listeningInput = input.listening == null ? null : object(input.listening, 'listening');
  const readingInput = input.reading == null ? null : object(input.reading, 'reading');
  const writingInput = input.writing == null ? null : object(input.writing, 'writing');
  const speakingInput = input.speaking == null ? null : object(input.speaking, 'speaking');

  const listening = listeningInput && {
    mediaMode: (() => {
      const fallback = urls(listeningInput.audioUrls, 'listening.audioUrls').length ? 'SHARED' : 'PER_PART';
      const value = string(listeningInput.mediaMode ?? fallback, 'listening.mediaMode', 20);
      if (!['SHARED', 'PER_PART'].includes(value)) throw new Error('listening.mediaMode is invalid');
      return value as 'SHARED' | 'PER_PART';
    })(),
    audioUrls: urls(listeningInput.audioUrls, 'listening.audioUrls'),
    parts: await Promise.all(array(listeningInput.parts ?? [], 'listening.parts', 4).map(async (item, index) => {
      const part = object(item, `listening.parts[${index}]`);
      return { _id: id(part._id, `listening.parts[${index}]._id`), number: Number(part.number), audioUrls: urls(part.audioUrls, `listening.parts[${index}].audioUrls`), questionGroups: await questionGroups(part.questionGroups, `listening.parts[${index}].questionGroups`, 'LISTENING', status === 'PUBLISHED') };
    })),
  };
  const reading = readingInput && {
    passages: await Promise.all(array(readingInput.passages ?? [], 'reading.passages', 3).map(async (item, index) => {
      const passage = object(item, `reading.passages[${index}]`);
      return { _id: id(passage._id, `reading.passages[${index}]._id`), number: Number(passage.number), title: string(passage.title ?? '', `reading.passages[${index}].title`, 500), content: content(passage.content, `reading.passages[${index}].content`), questionGroups: await questionGroups(passage.questionGroups, `reading.passages[${index}].questionGroups`, 'READING', status === 'PUBLISHED') };
    })),
  };
  const prompt = (value: unknown, name: string, task: 'task1' | 'task2') => {
    if (value == null) return null;
    const item = object(value, name);
    const taskTypeValue = string(item.taskType ?? 'OTHER', `${name}.taskType`, 40);
    const taskType = writingTaskTypes[task].find(type => type === taskTypeValue);
    if (!taskType) throw new Error(`Invalid ${task} writing type`);
    return { _id: id(item._id, `${name}._id`), content: content(item.content, `${name}.content`), taskType };
  };
  const writing = writingInput && { task1: prompt(writingInput.task1, 'writing.task1', 'task1'), task2: prompt(writingInput.task2, 'writing.task2', 'task2') };
  const speaking = speakingInput && (() => {
    const part1 = object(speakingInput.part1 ?? {}, 'speaking.part1');
    const part2 = object(speakingInput.part2 ?? {}, 'speaking.part2');
    const part3 = object(speakingInput.part3 ?? {}, 'speaking.part3');
    const cueValue = part2.cueCard == null ? null : object(part2.cueCard, 'speaking.part2.cueCard');
    return {
      part1: { topics: array(part1.topics ?? [], 'speaking.part1.topics', 30).map((value, index) => { const topic = object(value, `speaking.part1.topics[${index}]`); return { title: string(topic.title, `speaking.part1.topics[${index}].title`, 500), questions: prompts(topic.questions, `speaking.part1.topics[${index}].questions`) }; }) },
      part2: { cueCard: cueValue && { _id: id(cueValue._id, 'speaking.part2.cueCard._id'), content: content(cueValue.content, 'speaking.part2.cueCard.content'), bulletPoints: array(cueValue.bulletPoints ?? [], 'speaking.part2.cueCard.bulletPoints', 30).map((item, index) => string(item, `bulletPoints[${index}]`, 1000)) }, followUpQuestions: prompts(part2.followUpQuestions, 'speaking.part2.followUpQuestions') },
      part3: { questions: prompts(part3.questions, 'speaking.part3.questions') },
    };
  })();
  if (status === 'PUBLISHED') {
    for (const section of [...(listening?.parts ?? []), ...(reading?.passages ?? [])]) {
      for (const group of section.questionGroups) assertQuestionLayout(group);
    }
  }
  return { title, description: string(input.description ?? '', 'description', 20_000), cover, status, durationMinutes, listening, reading, writing, speaking };
}

export async function serializeExams(documents: unknown[], includeAnswerKey = false) {
  const docs = documents as Array<{ toObject(): JsonObject }>;
  const plain = docs.map(document => document.toObject());
  const formatIds = [...new Set(plain.flatMap(exam => {
    const listening = exam.listening as { parts?: Array<{ questionGroups?: Array<{ formatId: { toString(): string } }> }> } | null;
    const reading = exam.reading as { passages?: Array<{ questionGroups?: Array<{ formatId: { toString(): string } }> }> } | null;
    return [...(listening?.parts ?? []), ...(reading?.passages ?? [])].flatMap(section => (section.questionGroups ?? []).map(group => group.formatId.toString()));
  }))];
  const formats = await QuestionFormatModel.find({ _id: { $in: formatIds } });
  const types = new Map(formats.map(format => [format._id.toString(), format]));
  const serializeGroups = (groups: unknown[]) => groups.map(value => {
    const group = value as JsonObject & { formatId: { toString(): string }; questions: JsonObject[] };
    const format = types.get(group.formatId.toString());
    if (!format) throw new Error('Exam references a missing question format');
    const type = format.config.answerType;
    const { formatId: _formatId, ...safe } = group;
    const inheritedOptions = (group.options as unknown[] | undefined)?.length ? group.options : format.config.options;
    return { ...safe, formatCode: format.code, formatVersion: format.version, type,
      options: inheritedOptions,
      questions: group.questions.map(question => ({ ...question, type })) };
  });
  return plain.map(exam => {
    if (!includeAnswerKey) delete exam.answerKey;
    const listening = exam.listening as { mediaMode?: string; audioUrls?: string[]; parts?: Array<JsonObject & { questionGroups: unknown[] }> } | null;
    const reading = exam.reading as { passages?: Array<JsonObject & { questionGroups: unknown[] }> } | null;
    return { ...exam, _id: String(exam._id), createdAt: exam.createdAt instanceof Date ? exam.createdAt.toISOString() : exam.createdAt,
      listening: listening && { ...listening, mediaMode: listening.mediaMode ?? (listening.audioUrls?.length ? 'SHARED' : 'PER_PART'), parts: (listening.parts ?? []).map(part => ({ ...part, questionGroups: serializeGroups(part.questionGroups) })) },
      reading: reading && { ...reading, passages: (reading.passages ?? []).map(passage => ({ ...passage, questionGroups: serializeGroups(passage.questionGroups) })) },
    };
  });
}

export async function latestExamFormatId() {
  const format = await ExamFormatModel.findOne({ code: 'IELTS_ACADEMIC' }).sort({ version: -1 }).orFail();
  return format._id;
}

export { ExamModel };
