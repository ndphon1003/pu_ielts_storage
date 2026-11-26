import { Option, QuestionGroup, QuestionType, Skill } from './practice';

export interface QuestionFormat {
  code: string;
  label: string;
  type: QuestionType;
  skills: Skill[];
  sharedOptions?: boolean;
  preset?: string[];
  layout?: NonNullable<QuestionGroup['layout']>;
}
const both: Skill[] = ['reading', 'listening'];
export const QUESTION_FORMATS: QuestionFormat[] = [
  { code: 'SHORT_ANSWER', label: 'Short answer', type: 'TEXT', skills: both },
  {
    code: 'SINGLE_CHOICE',
    label: 'Multiple choice — one answer',
    type: 'SINGLE_CHOICE',
    skills: both,
  },
  {
    code: 'MULTIPLE_CHOICE',
    label: 'Multiple choice — several answers',
    type: 'MULTIPLE_CHOICE',
    skills: both,
  },
  {
    code: 'TRUE_FALSE_NOT_GIVEN',
    label: 'True / False / Not Given',
    type: 'SINGLE_CHOICE',
    skills: ['reading'],
    preset: ['TRUE', 'FALSE', 'NOT GIVEN'],
  },
  {
    code: 'YES_NO_NOT_GIVEN',
    label: 'Yes / No / Not Given',
    type: 'SINGLE_CHOICE',
    skills: ['reading'],
    preset: ['YES', 'NO', 'NOT GIVEN'],
  },
  { code: 'MATCHING', label: 'Matching', type: 'SINGLE_CHOICE', skills: both, sharedOptions: true },
  ...[
    ['HEADINGS', 'headings'],
    ['INFORMATION', 'information'],
    ['FEATURES', 'features'],
    ['SENTENCE_ENDINGS', 'sentence endings'],
  ].map(([code, label]): QuestionFormat => ({
    code: `MATCHING_${code}`,
    label: `Matching ${label}`,
    type: 'SINGLE_CHOICE',
    skills: ['reading'],
    sharedOptions: true,
  })),
  ...['FORM', 'NOTE', 'TABLE', 'FLOW_CHART', 'SUMMARY'].flatMap((kind): QuestionFormat[] => {
    const label = kind.toLowerCase().replace('_', '-');
    const skills: Skill[] = kind === 'FORM' ? ['listening'] : both;
    const layout = kind === 'TABLE' ? 'TABLE' : kind === 'FLOW_CHART' ? 'FLOW_CHART' : 'INLINE';
    return [
      {
        code: `${kind}_COMPLETION`,
        label: `${label[0].toUpperCase()}${label.slice(1)} completion — words`,
        type: 'TEXT',
        skills,
        layout,
      },
      {
        code: `${kind}_COMPLETION_OPTIONS`,
        label: `${label[0].toUpperCase()}${label.slice(1)} completion — options`,
        type: 'SINGLE_CHOICE',
        skills,
        sharedOptions: true,
        layout,
      },
    ];
  }),
  {
    code: 'SENTENCE_COMPLETION',
    label: 'Sentence completion',
    type: 'TEXT',
    skills: both,
    layout: 'INLINE',
  },
  ...['MAP', 'PLAN', 'DIAGRAM'].flatMap((kind): QuestionFormat[] => {
    const skills: Skill[] = kind === 'DIAGRAM' ? both : ['listening'];
    const label = kind[0] + kind.slice(1).toLowerCase();
    return [
      {
        code: kind === 'DIAGRAM' ? 'DIAGRAM_LABELING' : `${kind}_LABELING_TEXT`,
        label: `${label} labelling — words`,
        type: 'TEXT',
        skills,
      },
      {
        code: kind === 'DIAGRAM' ? 'DIAGRAM_LABELING_OPTIONS' : `${kind}_LABELING`,
        label: `${label} labelling — options`,
        type: 'SINGLE_CHOICE',
        skills,
        sharedOptions: true,
      },
    ];
  }),
];
export function questionFormat(
  group: Pick<QuestionGroup, 'type' | 'formatCode'>,
): QuestionFormat | undefined {
  return QUESTION_FORMATS.find(
    (format) =>
      format.code === (group.formatCode ?? (group.type === 'TEXT' ? 'SHORT_ANSWER' : group.type)),
  );
}
export function effectiveQuestions(group: QuestionGroup) {
  return group.questions.map((question) => ({
    ...question,
    type: group.type,
    wordLimit: group.wordLimit,
    options: question.options.length
      ? question.options
      : group.options?.length
        ? group.options
        : presetOptions(group),
  }));
}
export function presetOptions(group: QuestionGroup): Option[] {
  return (questionFormat(group)?.preset ?? []).map((label) => ({
    id: label.toLowerCase().replaceAll(' ', '_'),
    label,
    text: '',
  }));
}
export const WRITING_TASK_TYPES = {
  task1: [
    ['BAR_CHART', 'Bar chart'],
    ['LINE_GRAPH', 'Line graph'],
    ['PIE_CHART', 'Pie chart'],
    ['TABLE', 'Table'],
    ['MAP', 'Map'],
    ['PROCESS', 'Process / diagram'],
    ['MIXED', 'Mixed visuals'],
    ['OTHER', 'Other'],
  ],
  task2: [
    ['OPINION', 'Opinion / agree or disagree'],
    ['DISCUSSION', 'Discuss both views'],
    ['ADVANTAGES_DISADVANTAGES', 'Advantages / disadvantages'],
    ['PROBLEM_SOLUTION', 'Problem / solution'],
    ['TWO_PART', 'Two-part question'],
    ['OTHER', 'Other'],
  ],
};
