import { Exam, examSections, examSkills } from './practice';

/** Practice sets may be shorter than a full IELTS exam, but each enabled skill needs content. */
export function examValidationError(exam: Exam): string | null {
  if (!exam.title.trim()) return 'Give your exam a title first.';
  const sections = examSections(exam);
  if (!examSkills(exam).length) return 'Select at least one skill.';
  for (const skill of examSkills(exam)) {
    if (!sections.some((section) => section.skill === skill && section.questions.length))
      return `Add at least one question or task for ${skill}.`;
  }
  for (const section of sections) {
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
