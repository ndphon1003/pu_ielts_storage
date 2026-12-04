// Original persisted format: used to verify migration compatibility.
export const academicV1 = {
  code: 'IELTS_ACADEMIC',
  version: 1,
  name: 'IELTS Academic',
  config: {
    listening: { partCount: 4, questionsPerPart: 10 },
    reading: { passageCount: 3, questionCount: 40, timeLimitSeconds: 3600 },
    writing: {
      timeLimitSeconds: 3600,
      task1: { minWords: 150, suggestedTimeSeconds: 1200 },
      task2: { minWords: 250, suggestedTimeSeconds: 2400 },
    },
    speaking: { partCount: 3, part2: { preparationSeconds: 60, speakingTimeLimitSeconds: 120 } },
  },
};
