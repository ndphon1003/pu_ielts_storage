import { Router } from '../native-router.js';
import { isValidObjectId } from 'mongoose';
import { AttemptModel } from '../../models/attempt.model.js';
import { ExamModel, latestExamFormatId, parseExamPayload, serializeExams } from '../../services/exam.service.js';
import { validateAnswerKey } from '../../services/auto-grading.js';
import { requireAuth, requireTeacher } from '../middleware/auth.js';

export const examRouter = Router();

examRouter.get('/exams', requireAuth, requireTeacher, async (_request, response) => {
  response.json({ exams: await serializeExams(await ExamModel.find().select('+answerKey').sort({ createdAt: -1 }), true) });
});

examRouter.get('/exams/:id', requireAuth, async (request, response) => {
  if (!isValidObjectId(request.params.id)) { response.status(400).json({ error: 'Invalid exam ID' }); return; }
  const teacher = response.locals.user.role === 'TEACHER';
  const exam = await ExamModel.findById(request.params.id).select(teacher ? '+answerKey' : '-answerKey');
  if (!exam || (response.locals.user.role !== 'TEACHER' && response.locals.attempt?.examId.toString() !== exam.id)) { response.status(404).json({ error: 'Exam not found' }); return; }
  response.json({ exam: (await serializeExams([exam], teacher))[0] });
});

examRouter.post('/exams', requireAuth, requireTeacher, async (request, response) => {
  try {
    const input = await parseExamPayload(request.body);
    const exam = new ExamModel({ ...input, formatId: await latestExamFormatId() });
    if (request.body.answerKey !== undefined) exam.set('answerKey', validateAnswerKey((await serializeExams([exam]))[0], request.body.answerKey, input.status === 'PUBLISHED'));
    await exam.save();
    response.status(201).json({ exam: (await serializeExams([exam], true))[0] });
  } catch (error) { sendInputError(response, error); }
});

examRouter.put('/exams/:id', requireAuth, requireTeacher, async (request, response) => {
  if (!isValidObjectId(request.params.id)) { response.status(400).json({ error: 'Invalid exam ID' }); return; }
  try {
    const input = await parseExamPayload(request.body);
    const exam = await ExamModel.findById(request.params.id).select('+answerKey');
    if (!exam) { response.status(404).json({ error: 'Exam not found' }); return; }
    if (exam.status === 'DRAFT') {
      exam.set(input);
      const raw = request.body.answerKey ?? exam.get('answerKey');
      if (raw !== undefined) exam.set('answerKey', validateAnswerKey((await serializeExams([exam]))[0], raw, input.status === 'PUBLISHED'));
    }
    else {
      exam.title = input.title; exam.description = input.description; exam.cover = input.cover;
      exam.status = input.status;
    }
    await exam.save();
    response.json({ exam: (await serializeExams([exam], true))[0] });
  } catch (error) { sendInputError(response, error); }
});

examRouter.delete('/exams/:id', requireAuth, requireTeacher, async (request, response) => {
  if (!isValidObjectId(request.params.id)) { response.status(400).json({ error: 'Invalid exam ID' }); return; }
  if (await AttemptModel.exists({ examId: request.params.id })) { response.status(409).json({ error: 'This exam has student attempts and cannot be deleted' }); return; }
  const result = await ExamModel.deleteOne({ _id: request.params.id });
  if (!result.deletedCount) { response.status(404).json({ error: 'Exam not found' }); return; }
  response.status(204).send();
});

function sendInputError(response: import('../native-router.js').Response, error: unknown) {
  const message = error instanceof Error ? error.message : 'Invalid exam';
  response.status(400).json({ error: message });
}
