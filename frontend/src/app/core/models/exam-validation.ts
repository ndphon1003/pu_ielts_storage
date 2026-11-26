import { Exam, examSections, examSkills } from './practice';
import { questionFormat, WRITING_TASK_TYPES } from './question-formats';

/** Practice sets may be shorter than a full IELTS exam, but each enabled skill needs content. */
export function examValidationError(exam: Exam): string | null {
  if (!exam.title.trim()) return 'Give your exam a title first.';
  const sections = examSections(exam);
  if (!examSkills(exam).length) return 'Select at least one skill.';
  for (const task of ['task1', 'task2'] as const) {
    const type = exam.writing?.[task]?.taskType;
    if (type && !WRITING_TASK_TYPES[task].some((item) => item[0] === type))
      return `Choose a valid writing type for ${task}.`;
  }
  for (const skill of examSkills(exam)) {
    if (!sections.some((section) => section.skill === skill && section.questions.length))
      return `Add at least one question or task for ${skill}.`;
  }
  for (const section of sections) {
    for (const group of section.groups) {
      const format = questionFormat(group);
      if (!format || !format.skills.includes(section.skill) || format.type !== group.type)
        return 'Choose a compatible question format.';
      if (
        group.wordLimit != null &&
        (!Number.isInteger(group.wordLimit) || group.wordLimit < 1 || group.wordLimit > 100)
      )
        return 'Word limits must be between 1 and 100.';
      if (
        group.options?.length &&
        new Set(group.options.map((o) => o.id)).size !== group.options.length
      )
        return 'Shared choice IDs must be distinct.';
      if (group.layout && group.layout !== 'LIST') {
        if (group.type === 'MULTIPLE_CHOICE')
          return 'Use the question list layout for multiple-answer questions.';
        if (group.layout === 'DIAGRAM') {
          const positions = group.labelPositions ?? [];
          if (!group.content.imageUrls.length) return 'Upload an image for the diagram layout.';
          if (
            positions.length !== group.questions.length ||
            new Set(positions.map((p) => p.questionId)).size !== positions.length ||
            positions.some(
              (p) =>
                !group.questions.some((q) => q._id === p.questionId) ||
                !Number.isFinite(p.x) ||
                !Number.isFinite(p.y) ||
                p.x < 0 ||
                p.x > 100 ||
                p.y < 0 ||
                p.y > 100,
            )
          )
            return 'Position each diagram answer once, using percentages from 0 to 100.';
        } else {
          const slots = [...(group.template ?? '').matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1]));
          if (
            slots.length !== group.questions.length ||
            new Set(slots).size !== slots.length ||
            group.questions.some((q) => !slots.includes(q.numbers[0]))
          )
            return 'Include each question number exactly once in the layout, for example [1].';
        }
      }
    }
    if (!section.questions.length)
      return `Add a question to ${section.skill} ${section.title}, or remove the empty section.`;
    if (
      section.skill === 'reading' &&
      !section.content.text.trim() &&
      !section.content.imageUrls.length
    )
      return `Add text or an image for ${section.title}.`;
    for (const question of section.questions) {
      const group = section.groups.find((group) =>
        group.questions.some((item) => item._id === question._id),
      );
      if (
        !question.content.text.trim() &&
        !group?.template?.trim() &&
        !question.content.imageUrls.length &&
        !group?.content.imageUrls.length &&
        !section.content.imageUrls.length
      )
        return `Add a prompt or image for ${section.skill} ${section.title}, question ${question.numbers.join('–')}.`;
      if (question.type === 'SINGLE_CHOICE' || question.type === 'MULTIPLE_CHOICE') {
        if (
          question.options.length < 2 ||
          question.options.some(
            (option) =>
              !option.text.trim() &&
              !['TRUE', 'FALSE', 'NOT GIVEN', 'YES', 'NO'].includes(option.label),
          )
        )
          return 'Add at least two complete answer options for each choice question.';
        if (
          question.type === 'MULTIPLE_CHOICE' &&
          (!Number.isInteger(question.requiredSelections) ||
            (question.requiredSelections ?? 0) < 2 ||
            (question.requiredSelections ?? 0) > question.options.length)
        )
          return 'Check the number of selections for your multiple-choice question.';
      }
    }
  }
  return null;
}
