export const questionLayouts = ['LIST', 'INLINE', 'TABLE', 'FLOW_CHART', 'DIAGRAM'] as const;
export const writingTaskTypes = {
  task1: ['BAR_CHART', 'LINE_GRAPH', 'PIE_CHART', 'TABLE', 'MAP', 'PROCESS', 'MIXED', 'OTHER'],
  task2: ['OPINION', 'DISCUSSION', 'ADVANTAGES_DISADVANTAGES', 'PROBLEM_SOLUTION', 'TWO_PART', 'OTHER'],
} as const;

export function assertQuestionLayout(group: {
  layout?: string | null; template?: string | null; content: { imageUrls: string[] };
  questions: { _id: string; numbers: number[] }[];
  labelPositions?: { questionId: string; x: number; y: number }[];
}, answerType?: string): void {
  const layout = group.layout ?? 'LIST';
  if (!questionLayouts.includes(layout as typeof questionLayouts[number])) throw new Error('Invalid question layout');
  if (layout === 'LIST') return;
  if (answerType === 'MULTIPLE_CHOICE' || group.questions.some(q => q.numbers.length !== 1)) {
    throw new Error('Structured layouts require one answer per question');
  }
  if (layout === 'DIAGRAM') {
    if (!group.content.imageUrls.length) throw new Error('Diagram layout requires an image');
    const positions = group.labelPositions ?? [];
    if (positions.length !== group.questions.length || new Set(positions.map(p => p.questionId)).size !== positions.length ||
      positions.some(p => !group.questions.some(q => q._id === p.questionId) || !Number.isFinite(p.x) || !Number.isFinite(p.y) || p.x < 0 || p.x > 100 || p.y < 0 || p.y > 100)) {
      throw new Error('Every diagram question requires one valid label position');
    }
  } else {
    const slots = [...(group.template ?? '').matchAll(/\[(\d+)\]/g)].map(match => Number(match[1]));
    if (slots.length !== group.questions.length || new Set(slots).size !== slots.length ||
      group.questions.some(q => !slots.includes(q.numbers[0]!))) {
      throw new Error('The layout must contain each question number exactly once, for example [1]');
    }
  }
}
