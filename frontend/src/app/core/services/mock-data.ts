import { Attempt, Exam, User, content, emptyAnswers, emptyGrading } from '../models/practice';

export const DEMO_USERS: User[] = [
  {
    _id: 'student-1',
    fullName: 'Alex Morgan',
    email: 'student@ielts.test',
    role: 'STUDENT',
    isActive: true,
    joinedAt: '2026-08-01',
    targetBand: 7.5,
  },
  {
    _id: 'teacher-1',
    fullName: 'Sarah Wilson',
    email: 'teacher@ielts.test',
    role: 'TEACHER',
    isActive: true,
    joinedAt: '2026-07-01',
    targetBand: 9,
  },
  {
    _id: 'student-2',
    fullName: 'Minh Nguyen',
    email: 'minh@ielts.test',
    role: 'STUDENT',
    isActive: true,
    joinedAt: '2026-08-08',
    targetBand: 7,
  },
  {
    _id: 'student-3',
    fullName: 'Emma Chen',
    email: 'emma@ielts.test',
    role: 'STUDENT',
    isActive: true,
    joinedAt: '2026-08-10',
    targetBand: 7.5,
  },
  {
    _id: 'student-4',
    fullName: 'Daniel Park',
    email: 'daniel@ielts.test',
    role: 'STUDENT',
    isActive: true,
    joinedAt: '2026-08-12',
    targetBand: 6.5,
  },
  {
    _id: 'student-5',
    fullName: 'Sofia Tran',
    email: 'sofia@ielts.test',
    role: 'STUDENT',
    isActive: true,
    joinedAt: '2026-08-15',
    targetBand: 7,
  },
];

const passageText = `The quiet return of urban nature\n\nA  For much of the twentieth century, city planners treated nature as something that belonged outside the city. Streets were widened, rivers were hidden in concrete channels, and green spaces were often designed as decoration rather than functioning ecosystems. Today, a different approach is taking root.\n\nB  Urban ecologists have found that even modest areas of greenery can make a measurable difference. Trees provide shade, reduce surface temperatures and offer shelter to birds. Rain gardens collect water that would otherwise overwhelm drainage systems. These small interventions become more effective when they are connected.\n\nC  In one neighbourhood, residents transformed a disused railway corridor into a linear park. Instead of importing expensive ornamental plants, the project used species native to the region. Within three years, researchers recorded a significant increase in pollinating insects. The park also became a popular route for people walking to work.\n\nD  However, creating greener cities is not simply a matter of planting more trees. Maintenance, water availability and access must all be considered. A park that is difficult to reach may benefit fewer residents than a smaller space close to their homes. Community participation is therefore an important part of successful projects.\n\nE  The most promising schemes regard nature as essential urban infrastructure. They combine environmental research with local knowledge, adapting the design to each neighbourhood. Rather than attempting to recreate a wilderness, they make room for everyday encounters with the natural world.`;

export const DEMO_EXAMS: Exam[] = [
  {
    _id: 'exam-1',
    title: 'Full IELTS Practice Test 01',
    description:
      'A fresh opportunity to put all four skills into practice. Take your time, find your focus, and see how far you have come.',
    status: 'PUBLISHED',
    createdAt: '2026-09-08',
    cover: 'mountains',
    listening: {
      audioUrls: [],
      parts: [1, 2, 3, 4].map((number) => ({
        _id: `l-part-${number}`,
        number,
        audioUrls: number === 1 ? ['/audio/listening-part-1.wav'] : [],
        questionGroups: [
          {
            _id: `lg-${number}`,
            type: 'TEXT',
            instructions: 'Write NO MORE THAN TWO WORDS AND/OR A NUMBER for each answer.',
            content: content(
              number === 1
                ? 'Complete the student registration form.'
                : `Complete the notes for Part ${number}. Your teacher can attach the recording for this section.`,
            ),
            questions: (number === 1
              ? ['Full name', 'Phone number', 'Course', 'Start date', 'Course fee']
              : ['Main topic', 'Location', 'Date']
            ).map((label, index) => ({
              _id: `l-${number}-${index + 1}`,
              numbers: [(number - 1) * 10 + index + 1],
              type: 'TEXT',
              content: content(label),
              options: [],
            })),
          },
        ],
      })),
    },
    reading: {
      passages: [
        {
          _id: 'r-passage-1',
          number: 1,
          title: 'The quiet return of urban nature',
          content: content(passageText),
          questionGroups: [
            {
              _id: 'rg-1',
              type: 'SINGLE_CHOICE',
              instructions:
                'Do the following statements agree with the information in the passage?',
              content: content('Choose TRUE, FALSE or NOT GIVEN.'),
              questions: [
                'Twentieth-century planners always prioritised natural ecosystems.',
                'The railway park used plants native to the area.',
                'The project was funded entirely by local businesses.',
              ].map((text, index) => ({
                _id: `r-1-${index + 1}`,
                numbers: [index + 1],
                content: content(text),
                type: 'SINGLE_CHOICE',
                options: ['TRUE', 'FALSE', 'NOT GIVEN'].map((label) => ({
                  id: label.toLowerCase().replaceAll(' ', '_'),
                  label,
                  text: '',
                })),
              })),
            },
          ],
        },
      ],
    },
    writing: {
      task1: {
        _id: 'w-task-1',
        content: content(
          'The chart below shows the number of international students at three universities between 2010 and 2020.\n\nSummarise the information by selecting and reporting the main features, and make comparisons where relevant.',
          ['/images/writing-chart.svg'],
        ),
      },
      task2: {
        _id: 'w-task-2',
        content: content(
          'Some people believe that universities should focus on practical skills for employment, while others think academic knowledge is more important.\n\nDiscuss both views and give your own opinion. Include reasons and examples from your own knowledge or experience.',
        ),
      },
    },
    speaking: {
      part1: {
        topics: [
          {
            title: 'Your home and daily life',
            questions: [
              {
                _id: 's-1-1',
                content: content('What do you like most about the area where you live?'),
              },
              { _id: 's-1-2', content: content('How do you usually spend your weekends?') },
            ],
          },
        ],
      },
      part2: {
        cueCard: {
          _id: 's-2-1',
          content: content('Describe a place you visited that you would like to return to.'),
          bulletPoints: [
            'Where it is',
            'When you visited it',
            'What you did there',
            'And explain why you would like to go back',
          ],
        },
        followUpQuestions: [
          { _id: 's-2-2', content: content('Would you recommend this place to a friend?') },
        ],
      },
      part3: {
        questions: [
          {
            _id: 's-3-1',
            content: content('How has tourism changed the way people experience other cultures?'),
          },
          {
            _id: 's-3-2',
            content: content('What can cities do to make tourism more sustainable?'),
          },
        ],
      },
    },
  },
];
const base = DEMO_EXAMS[0];
DEMO_EXAMS.push(
  {
    ...structuredClone(base),
    _id: 'exam-2',
    title: 'Reading Focus · Our Changing Planet',
    description: 'Explore the natural world while building your reading confidence.',
    createdAt: '2026-09-06',
    cover: 'forest',
    listening: null,
    writing: null,
    speaking: null,
  },
  {
    ...structuredClone(base),
    _id: 'exam-3',
    title: 'Speaking · Places & Experiences',
    description: 'Find your voice. Practise familiar topics, a cue card, and a deeper discussion.',
    createdAt: '2026-09-04',
    cover: 'speaking',
    listening: null,
    reading: null,
    writing: null,
  },
  {
    ...structuredClone(base),
    _id: 'exam-4',
    title: 'Writing Workshop · Education',
    description: 'Turn your ideas into clear, well-structured arguments.',
    createdAt: '2026-09-02',
    cover: 'writing',
    listening: null,
    reading: null,
    speaking: null,
  },
  {
    ...structuredClone(base),
    _id: 'exam-5',
    title: 'Listening · Campus Life',
    description: 'Tune in to everyday conversations and academic situations.',
    createdAt: '2026-08-30',
    cover: 'listening',
    reading: null,
    writing: null,
    speaking: null,
  },
  {
    ...structuredClone(base),
    _id: 'exam-6',
    title: 'IELTS Practice Test 02',
    description: 'Your next full practice session.',
    status: 'DRAFT',
    createdAt: '2026-09-09',
    cover: 'mountains',
  },
);

function attempt(
  id: string,
  examId: string,
  studentId: string,
  status: Attempt['status'],
  date: string,
): Attempt {
  return {
    _id: id,
    examId,
    studentId,
    status,
    answers: emptyAnswers(),
    grading: emptyGrading(),
    startedAt: date,
    lastSavedAt: date,
    submittedAt: status === 'IN_PROGRESS' ? null : date,
    elapsedSeconds: 780,
  };
}
export const DEMO_ATTEMPTS: Attempt[] = [
  attempt('attempt-1', 'exam-2', 'student-1', 'IN_PROGRESS', '2026-09-09T08:30:00'),
  attempt('attempt-2', 'exam-1', 'student-1', 'GRADED', '2026-09-06T10:15:00'),
  attempt('attempt-3', 'exam-3', 'student-1', 'SUBMITTED', '2026-09-08T09:45:00'),
  attempt('attempt-4', 'exam-4', 'student-1', 'GRADED', '2026-09-03T11:20:00'),
  attempt('attempt-5', 'exam-2', 'student-2', 'SUBMITTED', '2026-09-09T09:10:00'),
  attempt('attempt-6', 'exam-1', 'student-3', 'SUBMITTED', '2026-09-09T08:15:00'),
];
DEMO_ATTEMPTS[0].answers.reading['r-1-1'] = { selectedOptionIds: ['false'] };
for (const [index, band] of [
  [1, 6],
  [3, 7],
]) {
  const item = DEMO_ATTEMPTS[index];
  item.grading = {
    ...emptyGrading(),
    skillScores:
      index === 1 ? { listening: 6.5, reading: 6, writing: 5.5, speaking: 6 } : { writing: band },
    releasedAt: item.submittedAt,
    gradedAt: item.submittedAt,
    overallFeedback:
      index === 1
        ? 'A thoughtful effort, Alex. Your ideas are clear and you are making steady progress. Focus on developing your examples in Writing and using a wider range of linking phrases. Keep practising — you are on the right track!'
        : 'Well done! Your argument is easy to follow and supported by relevant examples. Work on varying your sentence structures to make your writing even stronger.',
  };
}
DEMO_ATTEMPTS[1].answers.listening['l-1-1'] = { text: 'Sarah Johnson' };
DEMO_ATTEMPTS[1].answers.reading['r-1-1'] = { selectedOptionIds: ['false'] };
DEMO_ATTEMPTS[1].answers.writing['w-task-1'] = {
  text: 'The chart compares the number of international students at three universities over a ten-year period. Overall, all three institutions experienced growth, although the increase was most significant at University A. In 2010, University A enrolled approximately 200 students, while by 2020 this figure had risen to 800.',
};
DEMO_ATTEMPTS[3].answers.writing['w-task-2'] = {
  text: 'Universities play a vital role in preparing young people for their future. While practical skills help graduates enter the workplace, academic knowledge provides the foundation for innovation. In my view, both are essential. For example, an engineering student needs theoretical knowledge to understand why a bridge stands, as well as practical experience to design one safely. A balanced education allows students to adapt as their careers develop.',
};
DEMO_ATTEMPTS[4].answers.reading = {
  'r-1-1': { selectedOptionIds: ['false'] },
  'r-1-2': { selectedOptionIds: ['true'] },
  'r-1-3': { selectedOptionIds: ['not_given'] },
};
DEMO_ATTEMPTS[5].answers.listening = {
  'l-1-1': { text: 'Sarah Johnson' },
  'l-1-2': { text: '0123456789' },
  'l-1-3': { text: 'Academic English' },
};
