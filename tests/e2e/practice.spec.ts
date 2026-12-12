import { test, expect, Page } from '@playwright/test';
import type { Attempt, Exam } from '../../lib/practice-types';
import { emptyAnswers, emptyGrading } from '../../lib/exam-model.mjs';
import { emptyExam, enableSkill } from '../../lib/exam-editor-model.mjs';
import { gradeAutomatically, validateAnswerKey } from '../../server/src/services/auto-grading';
import { validTheme } from '../../server/src/theme-registry';

function fixtureExam(skill: 'reading' | 'writing' | 'speaking' | 'listening', n: number) {
  const exam = emptyExam();
  exam._id = String(n).padStart(24, '0');
  exam.title = skill[0].toUpperCase() + skill.slice(1) + ' practice';
  exam.status = 'PUBLISHED';
  enableSkill(exam, skill);
  if (exam.reading) {
    exam.reading.passages.splice(1);
    exam.reading.passages[0].content.text =
      'The library opens at nine. Read the passage and answer.';
    exam.reading.passages[0].questionGroups[0].questions[0].content.text =
      'When does the library open?';
  }
  if (exam.listening) {
    exam.listening.audioUrls = ['/audio/listening-part-1.wav'];
    for (const part of exam.listening.parts)
      part.questionGroups[0].questions[0].content.text = 'What is the place called?';
  }
  if (exam.writing) {
    exam.writing.task1!.content.text = 'Describe the chart. Write at least 150 words.';
    exam.writing.task2!.content.text =
      'Should cities improve public transport? Write at least 250 words.';
  }
  if (exam.speaking) {
    exam.speaking.part1.topics[0].questions[0].content.text = 'Where do you live?';
    exam.speaking.part2.cueCard!.content.text = 'Describe a place you enjoy visiting.';
    exam.speaking.part3.questions[0].content.text = 'How do cities change over time?';
  }
  return exam;
}
test.beforeEach(async ({ page }) => {
  let exams: Exam[] = [
    fixtureExam('reading', 1),
    fixtureExam('writing', 2),
    fixtureExam('speaking', 3),
    fixtureExam('listening', 4),
  ];
  exams.push({ ...fixtureExam('writing', 5), title: 'Draft practice', status: 'DRAFT' });
  exams.push({ ...fixtureExam('reading', 6), title: 'Timed exercise', durationMinutes:1 });
  let attempts: Attempt[] = [];
  const links = new Map<string, { id: string; key?: string; accessToken?: string }>();
  let siteTheme='basic';
  let sequence = 10;
  const teacher = { _id: 'teacher', username: 'owner', fullName: 'Test Teacher', role: 'TEACHER' };
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace('/api/v1', '');
    const method = request.method();
    const bearer = request.headers()['authorization']?.replace('Bearer ', '');
    const isTeacher = bearer === 'teacher-preview-token';
    const link = [...links.values()].find((link) => link.accessToken === bearer);
    const guest = link && attempts.find((a) => a._id === link.id && !a.revokedAt);
    const fail = (status: number, error: string) => route.fulfill({ status, json: { error } });
    const visible = (attempt: Attempt) => {
      const result = { ...attempt, grading: isTeacher ? {...attempt.grading, gradedBy: 'owner'} : attempt.grading.releasedAt ? attempt.grading : emptyGrading() };
      if (!['SUBMITTED','GRADED'].includes(result.status)) delete result.autoResult;
      return result;
    };
    if(path==='/settings/theme'){
      if(method==='GET')return route.fulfill({json:{theme:siteTheme}});
      if(!isTeacher)return fail(403,'Teacher access required');
      const body=request.postDataJSON();if(!validTheme(body.theme))return fail(400,'Choose a supported theme');
      siteTheme=body.theme;return route.fulfill({json:{theme:siteTheme}});
    }
    if (path === '/auth/login') {
      const body = request.postDataJSON();
      return body.login === 'owner' && body.password === 'preview-password'
        ? route.fulfill({ json: { accessToken: 'teacher-preview-token', user: teacher } })
        : fail(401, 'Invalid credentials');
    }
    if (path === '/auth/me')
      return isTeacher
        ? route.fulfill({ json: { user: teacher } })
        : fail(403, 'Teacher access required');
    if (path.startsWith('/auth/')) return fail(404, 'Not found');
    const invitation = /^\/invitations\/([^/]+)(\/start)?$/.exec(path);
    if (invitation) {
      const state = links.get(invitation[1]);
      const attempt = state && attempts.find((a) => a._id === state.id);
      const exam = attempt && exams.find((e) => e._id === attempt.examId);
      if (
        !state ||
        !attempt ||
        !exam ||
        attempt.revokedAt ||
        (attempt.status === 'INVITED' && exam.status !== 'PUBLISHED')
      )
        return fail(404, 'This invitation is unavailable');
      if (method === 'GET')
        return route.fulfill({
          json: {
            invitation: { id: attempt._id, claimed: attempt.status !== 'INVITED' },
            exam: {
              title: exam.title,
              description: exam.description,
              durationMinutes: exam.durationMinutes??null,
              skills: ['reading', 'listening', 'writing', 'speaking'].filter(
                (skill) => exam[skill as keyof Exam],
              ),
            },
          },
        });
      const body = request.postDataJSON();
      if (state.key && state.key !== body.clientKey)
        return fail(409, 'This link has already been used.');
      if (!body.learner.fullName || !body.learner.email)
        return fail(400, 'Enter your full name and email');
      if (!state.key) {
        state.key = body.clientKey;
        state.accessToken = 'guest.' + attempt._id;
        attempt.status = 'IN_PROGRESS';
        attempt.startedAt = new Date().toISOString();
        attempt.deadlineAt = exam.durationMinutes?new Date(Date.parse(attempt.startedAt)+exam.durationMinutes*60000).toISOString():null;
        attempt.tabSwitchCount=0;
        attempt.learner = { ...body.learner, email: body.learner.email.trim().toLowerCase() };
      }
      return route.fulfill({
        status: 201,
        json: { accessToken: state.accessToken, attempt: visible(attempt) },
      });
    }
    const exportMatch = /^\/exams\/([^/]+)\/invitations$/.exec(path);
    if (exportMatch) {
      if (!isTeacher) return fail(403, 'Teacher access required');
      const exam = exams.find((e) => e._id === exportMatch[1]);
      if (exam?.status !== 'PUBLISHED') return fail(409, 'Publish this exam first');
      const id = String(++sequence).padStart(24, '0');
      const token = String(sequence).padStart(43, 'x');
      const now = new Date().toISOString();
      const attempt: Attempt = {
        _id: id,
        examId: exam._id,
        learner: null,
        status: 'INVITED',
        invitedAt: now,
        revokedAt: null,
        startedAt: null,
        submittedAt: null,
        lastSavedAt: now,
        elapsedSeconds: 0,
        answers: emptyAnswers(),
        grading: emptyGrading(),
      };
      attempts.push(attempt);
      links.set(token, { id });
      return route.fulfill({ status: 201, json: { token, attempt } });
    }
    if (path === '/exams') {
      if (!isTeacher) return fail(403, 'Teacher access required');
      if (method === 'GET') return route.fulfill({ json: { exams } });
      const exam = {
        ...request.postDataJSON(),
        _id: String(++sequence).padStart(24, '0'),
        createdAt: new Date().toISOString(),
      };
      exams.push(exam);
      return route.fulfill({ status: 201, json: { exam } });
    }
    const examMatch = /^\/exams\/([^/]+)$/.exec(path);
    if (examMatch) {
      const exam = exams.find((e) => e._id === examMatch[1]);
      if (!exam || (!isTeacher && guest?.examId !== exam._id)) return fail(404, 'Exam not found');
      if (method === 'GET') {
        const visibleExam = { ...exam };
        if (!isTeacher) delete visibleExam.answerKey;
        return route.fulfill({ json: { exam: visibleExam } });
      }
      if (!isTeacher) return fail(403, 'Teacher access required');
      if (method === 'DELETE') {
        const deletedIds=new Set(attempts.filter(a=>a.examId===exam._id).map(a=>a._id));
        exams = exams.filter((e) => e._id !== exam._id);
        attempts = attempts.filter(a=>a.examId!==exam._id);
        for(const [token,link] of links)if(deletedIds.has(link.id))links.delete(token);
        return route.fulfill({ status: 204 });
      }
      Object.assign(exam, request.postDataJSON());
      return route.fulfill({ json: { exam } });
    }
    if (path === '/attempts')
      return isTeacher
        ? route.fulfill({ json: { attempts } })
        : fail(403, 'Teacher access required');
    const copyMatch=/^\/attempts\/([^/]+)\/link$/.exec(path);
    if(copyMatch){
      if(!isTeacher)return fail(403,'Teacher access required');
      const attempt=attempts.find(a=>a._id===copyMatch[1]&&!a.revokedAt);
      const entry=attempt&&[...links.entries()].find(([,link])=>link.id===attempt._id);
      const exam=attempt&&exams.find(e=>e._id===attempt.examId);
      if(!entry||!exam||(attempt.status==='INVITED'&&exam.status!=='PUBLISHED'))return fail(404,'This session link is unavailable');
      return route.fulfill({json:{token:entry[0]}});
    }
    const attemptMatch = /^\/attempts\/([^/]+)(?:\/(progress|submit|grading|revoke))?$/.exec(path);
    if (attemptMatch) {
      if (!isTeacher && !guest) return fail(401, 'Session access expired');
      const attempt = attempts.find(
        (a) => a._id === attemptMatch[1] && (isTeacher || guest?._id === a._id),
      );
      if (!attempt) return fail(404, 'Session not found');
      const action = attemptMatch[2];
      if (!action) return route.fulfill({ json: { attempt: visible(attempt), serverNow:new Date().toISOString() } });
      if (action === 'revoke' || action === 'grading') {
        if (!isTeacher) return fail(403, 'Teacher access required');
        if (action === 'revoke') attempt.revokedAt = new Date().toISOString();
        else {
          const body = request.postDataJSON();
          if (Object.keys(body.grading).some(key => !['skillScores','questionFeedback','overallFeedback'].includes(key))) return fail(400,'grading contains unsupported fields');
          for (const [id, point] of Object.entries(attempt.autoResult?.points ?? {})) {
            body.grading.questionFeedback[id] = {score:point.score,comment:body.grading.questionFeedback[id]?.comment ?? ''};
          }
          const now = new Date().toISOString();
          attempt.grading = {
            ...body.grading,
            gradedAt: now,
            releasedAt: body.publish ? now : null,
          };
          if (body.publish) attempt.status = 'GRADED';
        }
      } else {
        if (!guest || attempt.status !== 'IN_PROGRESS')
          return fail(409, 'This session can no longer be edited');
        const body = request.postDataJSON();
        attempt.answers = body.answers;
        attempt.elapsedSeconds = body.elapsedSeconds;
        attempt.tabSwitchCount=Math.max(attempt.tabSwitchCount??0,body.tabSwitchCount??0);
        if (action === 'submit') {
          attempt.status = 'SUBMITTED';
          attempt.submittedAt = new Date().toISOString();
          const exam = exams.find(e => e._id === attempt.examId);
          if (exam?.answerKey && Object.keys(exam.answerKey).length) {
            const key = validateAnswerKey(exam, exam.answerKey, true);
            const { skills, points, feedback } = gradeAutomatically(exam, key, body.answers);
            attempt.autoResult = { skills, points };
            attempt.grading.questionFeedback = feedback;
          }
        }
      }
      return route.fulfill({ json: { attempt: visible(attempt) } });
    }
    if (path === '/media') {
      if (!isTeacher && (!guest || guest.status !== 'IN_PROGRESS'))
        return fail(403, 'Active session required');
      const type = request.headers()['content-type'];
      return route.fulfill({
        status: 201,
        json: {
          url: type.startsWith('image/')
            ? '/images/writing.svg'
            : type.startsWith('video/')
              ? '/media/listening-preview.mp4'
              : '/audio/listening-part-1.wav',
        },
      });
    }
    return fail(404, 'Not found');
  });
});
async function teacherLogin(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Username', { exact: true }).fill('owner');
  await page.getByLabel('Password', { exact: true }).fill('preview-password');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/teacher\/dashboard$/);
}
async function exportLink(page: Page, title: string) {
  await page.goto('/teacher/exams');
  await page
    .getByRole('row')
    .filter({ hasText: title })
    .getByRole('button', { name: 'Export link', exact: true })
    .click();
  await expect(page.getByLabel('Exam link', { exact: true })).toHaveValue(/\/join\//);
  return page.getByLabel('Exam link', { exact: true }).inputValue();
}
async function enterGuest(page: Page, url: string, email = 'learner@example.test') {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.removeItem('ielts-jwt');
    sessionStorage.removeItem('ielts-jwt');
  });
  await page.goto(url);
  await page.getByLabel('Full name', { exact: true }).fill('Minh Nguyen');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Class (optional)', { exact: true }).fill('IELTS A');
  await page.getByRole('button', { name: 'Start exam', exact: true }).click();
  await expect(page).toHaveURL(/\/session\/[a-f0-9]{24}$/);
  return page.url().split('/').pop()!;
}
async function startGuest(page: Page, title: string) {
  await teacherLogin(page);
  return enterGuest(page, await exportLink(page, title));
}
test('only the teacher logs in and draft exams cannot export links', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('No account is needed.', { exact: false })).toBeVisible();
  await page.goto('/teacher/exams');
  await expect(page).toHaveURL(/\/login\?/);
  await teacherLogin(page);
  await expect(page.getByRole('link', { name: 'My students', exact: true })).toHaveCount(0);
  await page.goto('/teacher/exams');
  await expect(
    page
      .getByRole('row')
      .filter({ hasText: 'Draft practice' })
      .getByRole('button', { name: 'Export link' }),
  ).toBeDisabled();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('link', { name: 'Learner sessions' })).toBeVisible();
});
test('one link requires learner details, persists an answer and cannot be reused by another browser', async ({
  page,
}) => {
  await teacherLogin(page);
  const url = await exportLink(page, 'Reading practice');
  await page.screenshot({ path: 'test-results/teacher-export-link.png', fullPage: true });
  await page.goto(url);
  await page.screenshot({ path: 'test-results/learner-entry.png', fullPage: true });
  await expect(page.getByRole('button', { name: 'Start exam', exact: true })).toBeDisabled();
  const id = await enterGuest(page, url);
  await page.getByRole('textbox', { name: 'Answer 1', exact: true }).fill('nine');
  await page.getByRole('button', { name: 'Save progress', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Progress saved');
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Answer 1', exact: true })).toHaveValue('nine');
  await page.goto(url);
  await expect(page).toHaveURL(new RegExp('/session/' + id + '$'));
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.goto(url);
  await expect(page.getByText('This link has already been used.', { exact: false })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Answer 1', exact: true })).toHaveCount(0);
  await page.screenshot({ path: 'test-results/claimed-link.png', fullPage: true });
});
test('separate links keep two sessions for the same email and teacher can revoke one', async ({
  page,
}) => {
  const first = await startGuest(page, 'Reading practice');
  await teacherLogin(page);
  const second = await enterGuest(page, await exportLink(page, 'Reading practice'));
  expect(second).not.toBe(first);
  await teacherLogin(page);
  await page.goto('/teacher/attempts');
  const rows = page.getByRole('row').filter({ hasText: 'Minh Nguyen' });
  await expect(rows).toHaveCount(2);
  await page.screenshot({ path: 'test-results/teacher-sessions.png', fullPage: true });
  await rows.first().getByRole('button', { name: 'Revoke access' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Revoke access', exact: true })
    .click();
  await expect(rows.first()).toContainText('Revoked');
  await page.goto('/session/' + second);
  await expect(page).toHaveURL(/\/session-unavailable$/);
});
test('submission and private teacher grading remain per session until result publication', async ({
  page,
}) => {
  const id = await startGuest(page, 'Writing practice');
  await page
    .getByRole('textbox', { name: 'Writing response for Task 1' })
    .fill('The chart shows a steady increase.');
  await page.getByRole('button', { name: 'Next section' }).click();
  await page
    .getByRole('textbox', { name: 'Writing response for Task 2' })
    .fill('Public transport improves access.');
  await page.getByRole('button', { name: 'Submit exam', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Submit exam', exact: true }).click();
  await expect(page).toHaveURL(new RegExp('/session/' + id + '/results$'));
  await expect(page.getByRole('button', { name: 'Practise again' })).toHaveCount(0);
  await expect(page.locator('.theme-result-header').getByRole('link',{name:'Back to home',exact:true})).toBeVisible();
  await expect(page.locator('.theme-result-art')).toHaveCount(0);
  await teacherLogin(page);
  await page.goto('/teacher/attempts/' + id);
  await expect(page.getByText('learner@example.test', { exact: true })).toBeVisible();
  await expect(page.locator('.theme-result-header').getByRole('link',{name:'Back to learner sessions',exact:true})).toBeVisible();
  await expect(page.locator('.theme-result-header-decorated')).toHaveCount(0);
  await page.getByLabel('Band score').fill('7');
  await page
    .getByPlaceholder('Share your overall feedback…')
    .fill('Good structure. Keep developing your examples.');
  await page.getByRole('button', { name: 'Save grading', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Grading saved');
  await page.goto('/session/' + id + '/results');
  await expect(
    page.getByText('Good structure. Keep developing your examples.', { exact: true }),
  ).toHaveCount(0);
  await teacherLogin(page);
  await page.goto('/teacher/attempts/' + id);
  await page.getByRole('button', { name: 'Publish result', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Publish result', exact: true })
    .click();
  await expect(page.getByRole('status')).toContainText('Results published');
  await page.goto('/session/' + id + '/results');
  await expect(
    page.getByText('Good structure. Keep developing your examples.', { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: 'test-results/guest-result.png', fullPage: true });
});
test('teacher answer option controls align on desktop and wrap on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await teacherLogin(page);
  await page.goto('/teacher/exams/new');
  await page.getByLabel('Exam title').fill('Answer option alignment');
  for (const skill of ['Listening', 'Writing', 'Speaking'])
    await page.locator('.skill-selector label').filter({ hasText: skill }).getByRole('checkbox').uncheck();
  await page.getByRole('button', { name: 'Add content', exact: true }).click();
  const group = page.locator('.editor-group').first();
  await group.getByLabel('Question format').selectOption('SINGLE_CHOICE');
  const row = group.locator('.option-row').first();
  const answer = row.getByLabel('Option text', { exact: true });
  const remove = row.getByRole('button', { name: 'Remove option', exact: true });
  await answer.fill('A long answer option that needs more space than its letter label.');
  await expect(row).toHaveCSS('display','flex');
  const geometry = await row.evaluate(el=>{
    const [a,b]=Array.from(el.querySelectorAll('input')).map(input=>input.getBoundingClientRect());
    const c=el.querySelector('button')!.getBoundingClientRect();
    return {labelOffset:Math.abs(a.bottom-c.bottom),answerOffset:Math.abs(b.bottom-c.bottom),labelWidth:a.width,answerWidth:b.width, labelX:a.x,answerX:b.x,buttonX:c.x};
  });
  expect(geometry.labelOffset,JSON.stringify(geometry)).toBeLessThanOrEqual(1);
  expect(geometry.answerOffset).toBeLessThanOrEqual(1);
  expect(geometry.answerWidth).toBeGreaterThan(geometry.labelWidth);
  expect(geometry.labelX).toBeLessThan(geometry.answerX);
  expect(geometry.answerX).toBeLessThan(geometry.buttonX);
  await page.setViewportSize({ width: 390, height: 844 });
  const mobileAnswer = (await answer.boundingBox())!;
  const mobileRemove = (await remove.boundingBox())!;
  const mobileRow = (await row.boundingBox())!;
  expect(mobileRemove.y).toBeGreaterThanOrEqual(mobileAnswer.y + mobileAnswer.height);
  expect(mobileRemove.x + mobileRemove.width).toBeLessThanOrEqual(mobileRow.x + mobileRow.width + 1);
  await remove.click();
  await expect(group.getByLabel('Option text', { exact: true })).toHaveCount(2);
});
test('teacher authors native Reading formats and guest answers survive reload on mobile', async ({
  page,
}) => {
  await teacherLogin(page);
  await page.goto('/teacher/exams/new');
  await page.getByLabel('Exam title').fill('Reading formats coverage');
  for (const skill of ['Listening', 'Writing', 'Speaking'])
    await page
      .locator('.skill-selector label')
      .filter({ hasText: skill })
      .getByRole('checkbox')
      .uncheck();
  await page.getByRole('button', { name: 'Add content', exact: true }).click();
  for (const passage of ['Passage 3', 'Passage 2']) {
    await page.getByRole('button', { name: passage, exact: true }).click();
    await page.getByRole('button', { name: 'Remove section', exact: true }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Remove section', exact: true })
      .click();
  }
  await page
    .getByLabel('Passage text', {exact:true})
    .fill('The library opens at nine. The first paragraph describes the library.');
  await page.getByLabel('Passage text', {exact:true}).selectText();
  await page.getByRole('group', {name:'Passage text formatting'}).getByRole('button',{name:'Bold',exact:true}).click();
  await expect(page.getByRole('region',{name:'Passage text live preview'}).locator('strong')).toHaveText('The library opens at nine. The first paragraph describes the library.');
  const groups = page.locator('.editor-group');
  await groups.nth(0).getByLabel('Question format').selectOption('TRUE_FALSE_NOT_GIVEN');
  await groups
    .nth(0)
    .getByRole('textbox', { name: 'Question 1 prompt' })
    .fill('The library opens at nine.');
  await page.getByRole('button', { name: 'Add question group', exact: true }).click();
  await groups.nth(1).getByLabel('Question format').selectOption('MATCHING_HEADINGS');
  await groups.nth(1).getByRole('textbox', { name: 'Question 2 prompt' }).fill('Paragraph A');
  const headings = groups.nth(1).getByLabel('Shared option text');
  for (const [index, text] of [
    'Opening the library',
    'A new building',
    'Research methods',
  ].entries())
    await headings.nth(index).fill(text);
  await page.getByRole('button', { name: 'Add question group', exact: true }).click();
  await groups.nth(2).getByLabel('Question format').selectOption('TABLE_COMPLETION');
  const tableBuilder = groups.nth(2).getByRole('region', { name: 'Table builder' });
  await groups.nth(2).getByText('Advanced template', { exact: true }).click();
  await groups.nth(2).getByLabel('Table rows').fill('Place | Opening time | Date | Country | Notes | Material\nLibrary | [3] | 1930s | Germany | Usually manufactured as a component | Insulation');
  await groups.nth(2).getByText('Advanced template', { exact: true }).click();
  await tableBuilder.getByRole('button', { name: 'Add row', exact: true }).click();
  await tableBuilder.getByLabel('Row 3, column 1', { exact: true }).fill('Gym');
  await tableBuilder.getByRole('button', { name: 'Add answer to row 3, column 2', exact: true }).click();
  await tableBuilder.getByRole('button', { name: 'Add column', exact: true }).click();
  await expect(tableBuilder.getByLabel('Row 3, column 7', { exact: true })).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await tableBuilder.getByRole('button', { name: 'Delete column 7', exact: true }).click();
  await expect(tableBuilder.getByLabel('Row 3, column 7', { exact: true })).toHaveCount(0);
  await tableBuilder.getByRole('button', { name: 'Add row', exact: true }).click();
  await expect(tableBuilder.getByLabel('Row 4, column 1', { exact: true })).toBeVisible();
  page.once('dialog', dialog => dialog.accept());
  await tableBuilder.getByRole('button', { name: 'Delete row 4', exact: true }).click();
  await expect(tableBuilder.getByLabel('Row 4, column 1', { exact: true })).toHaveCount(0);
  await expect(groups.nth(2).getByText('2 answer slots created.', { exact: false })).toBeVisible();
  await groups.nth(2).getByText('Preview this question group').click();
  await expect(groups.nth(2).getByRole('textbox', { name: 'Answer 4', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Add question group', exact: true }).click();
  await groups.nth(3).getByLabel('Question format').selectOption('DIAGRAM_LABELING');
  await groups.nth(3).getByLabel('Question layout').selectOption('DIAGRAM');
  await groups.nth(3).getByLabel('horizontal %').fill('0');
  await groups.nth(3).getByLabel('Vertical %').fill('100');
  await groups
    .nth(3)
    .locator('.upload-control input')
    .first()
    .setInputFiles({
      name: 'diagram.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        'base64',
      ),
    });
  await expect(groups.nth(3).getByAltText('Question group image')).toBeVisible();
  await page.getByRole('button', { name: 'Add question group', exact: true }).click();
  const inline = groups.nth(4);
  await inline.getByLabel('Question format').selectOption('NOTE_COMPLETION');
  await inline.getByLabel('Question layout').selectOption('INLINE');
  const completion = inline.getByLabel('Completion text', {exact:true});
  await completion.fill('Library notes\n- The library opens at [6].');
  await completion.evaluate((el: HTMLTextAreaElement)=>el.setSelectionRange(0, 'Library notes'.length));
  await inline.getByRole('group',{name:'Completion text formatting'}).getByRole('button',{name:'Heading 1',exact:true}).click();
  await expect(inline.getByRole('region',{name:'Completion text live preview'}).getByRole('heading',{name:'Library notes'})).toBeVisible();
  await completion.press('End');
  await completion.evaluate((el: HTMLTextAreaElement)=>el.setSelectionRange(el.value.length,el.value.length));
  await inline.getByRole('button',{name:'Insert answer slot',exact:true}).click();
  await expect(completion).toHaveValue(/\[6\].*\[7\]/s);
  await expect(inline.getByText('2 answer slots created.',{exact:false})).toBeVisible();
  await page.getByRole('button', { name: 'Preview exam', exact: true }).click();
  await page.getByRole('button', { name: 'Continue to answer key' }).click();
  await expect(page.getByRole('heading', {name:'Answer key',exact:true})).toBeVisible();
  const keyProgress = page.getByRole('progressbar',{name:'Answers completed'});
  await expect(keyProgress).toHaveAttribute('aria-valuenow','0');
  await expect(keyProgress).toHaveAttribute('aria-valuemax','7');
  const keyRow = page.locator('.answer-key-question').first();
  const keyPrompt = await keyRow.locator('.answer-key-prompt').boundingBox();
  const keyField = await keyRow.getByRole('combobox',{name:'Answer 1',exact:true}).boundingBox();
  expect(keyPrompt!.x).toBeLessThan(keyField!.x);
  expect(Math.abs((keyPrompt!.y+keyPrompt!.height/2)-(keyField!.y+keyField!.height/2))).toBeLessThan(8);

  await page.getByRole('combobox',{name:'Answer 1',exact:true}).selectOption({label:'TRUE'});
  await page.getByRole('combobox',{name:'Answer 2',exact:true}).selectOption({label:'A · Opening the library'});
  for(const [number,answer] of [[3,'nine'],[4,'eight'],[5,'library'],[6,'nine'],[7,'books']] as const) await page.getByRole('textbox',{name:'Answer '+number,exact:true}).fill(answer);
  await expect(keyProgress).toHaveAttribute('aria-valuenow','7');
  await page.screenshot({path:'test-results/answer-key-desktop.png',fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await expect(page.getByRole('combobox',{name:'Answer 1',exact:true})).toHaveValue('true');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.screenshot({path:'test-results/answer-key-mobile.png',fullPage:true});
  await page.setViewportSize({width:1440,height:1000});
  await page.getByRole('button', { name: 'Continue to publish' }).click();
  await page.getByRole('button', { name: 'Publish exam', exact: true }).click();
  await expect(page).toHaveURL(/\/teacher\/exams$/);
  const originalLink = await exportLink(page, 'Reading formats coverage');
  const attemptId = await enterGuest(page, originalLink);
  await expect(page.getByRole('article',{name:'Reading passage'}).locator('.formatted-text strong')).toHaveText('The library opens at nine. The first paragraph describes the library.');
  await page.getByRole('radio', { name: 'TRUE', exact: true }).check();
  const board = page.getByRole('region', { name: 'Matching questions' });
  const answer = board.getByRole('combobox', { name: 'Answer 2', exact: true });
  await expect(board.getByRole('combobox')).toHaveCount(1);
  const reference = board.getByRole('region', {name:'Shared answer choices'});
  await expect(reference).toBeVisible();
  await expect(reference.getByRole('listitem')).toHaveCount(3);
  await expect(reference.getByRole('listitem').nth(0)).toContainText('Opening the library');
  await expect(reference.getByRole('listitem').nth(1)).toContainText('A new building');
  await expect(reference.getByRole('button')).toHaveCount(0);
  await expect(board.locator('[draggable="true"], .matching-target')).toHaveCount(0);
  await expect(answer).toHaveValue('');
  await answer.selectOption({ label: 'B · A new building' });
  await expect(answer).not.toHaveValue('');
  await expect(answer.locator('option:checked')).toHaveText('B · A new building');
  await answer.selectOption('');
  await expect(answer).toHaveValue('');
  await answer.selectOption({ label: 'A · Opening the library' });
  const matching = await answer.inputValue();
  await expect(answer.locator('option:checked')).toHaveText('A · Opening the library');
  await expect(reference.getByRole('listitem')).toHaveCount(3);
  await page.getByRole('textbox', { name: 'Answer 3', exact: true }).fill('nine');
  await page.getByRole('textbox', { name: 'Answer 4', exact: true }).fill('eight');
  await page.getByRole('textbox', { name: 'Answer 5', exact: true }).fill('library');
  await expect(page.locator('.formatted-completion').getByRole('heading',{name:'Library notes'})).toBeVisible();
  const inlineAnswer = page.getByRole('textbox',{name:'Answer 6',exact:true});
  await expect(inlineAnswer).toBeVisible();
  const completionBlock = page.locator('.formatted-completion');
  await expect(completionBlock.locator('.inline-answer small')).toHaveCount(0);
  const geometry = await inlineAnswer.evaluate(el=>{
    const line=el.closest('.format-line')!;
    const marker=line.querySelector('.format-list-marker')!.getBoundingClientRect();
    const copy=line.querySelector('.format-line-copy')!;
    const range=document.createRange();
    range.selectNodeContents(copy.firstChild!);
    const text=range.getBoundingClientRect();
    const input=el.getBoundingClientRect();
    return {markerOffset:Math.abs((marker.top+marker.height/2)-(text.top+text.height/2)),inputHeight:input.height,inputOffset:Math.abs((input.top+input.height/2)-(text.top+text.height/2))};
  });
  expect(geometry.markerOffset).toBeLessThan(12);
  expect(geometry.inputHeight).toBeLessThanOrEqual(36);
  expect(geometry.inputOffset).toBeLessThan(12);
  await inlineAnswer.fill('one two three');
  await expect(inlineAnswer).toHaveAttribute('aria-invalid','true');
  await expect(page.getByText(/Question 6:.*word limit exceeded/)).toBeVisible();
  await inlineAnswer.fill('nine');
  await expect(inlineAnswer).not.toHaveAttribute('aria-invalid','true');
  await expect(page.getByText(/Question 6:.*word limit exceeded/)).toHaveCount(0);
  await page.getByRole('textbox',{name:'Answer 7',exact:true}).fill('books');
  await page.getByRole('button', { name: 'Save progress' }).click();
  await page.reload();
  await expect(page.getByRole('radio', { name: 'TRUE', exact: true })).toBeChecked();
  await expect(page.getByRole('combobox', { name: 'Answer 2', exact: true })).toHaveValue(matching);
  await expect(page.getByRole('textbox', { name: 'Answer 3', exact: true })).toHaveValue('nine');
  await expect(page.getByRole('textbox', { name: 'Answer 4', exact: true })).toHaveValue('eight');
  await expect(page.getByRole('textbox', { name: 'Answer 5', exact: true })).toHaveValue('library');
  await expect(page.getByRole('textbox',{name:'Answer 6',exact:true})).toHaveValue('nine');
  await expect(page.getByRole('textbox',{name:'Answer 7',exact:true})).toHaveValue('books');
  const divider = page.getByRole('separator', {name:'Resize reading passage and questions'});
  const passage = page.getByRole('article', {name:'Reading passage'});
  await expect(divider).toHaveAttribute('aria-valuenow','50');
  await divider.scrollIntoViewIfNeeded();
  const originalWidth = (await passage.boundingBox())!.width;
  const handle = (await divider.boundingBox())!;
  await page.mouse.move(handle.x+handle.width/2, handle.y+Math.min(handle.height/2,50));
  await page.mouse.down();
  await page.mouse.move(handle.x+handle.width/2+80,handle.y+Math.min(handle.height/2,50),{steps:8});
  await page.mouse.up();
  expect((await passage.boundingBox())!.width).toBeGreaterThan(originalWidth);
  await divider.focus();
  await divider.press('Home');
  await expect(divider).toHaveAttribute('aria-valuenow','30');
  await divider.press('End');
  await expect(divider).toHaveAttribute('aria-valuenow','70');
  const tableScroll = page.getByRole('region', {name:'Scrollable table completion'});
  const dateCell = tableScroll.getByRole('cell', {name:'1930s', exact:true});
  await expect(dateCell).toHaveCSS('white-space','nowrap');
  expect(await tableScroll.evaluate(el=>el.scrollWidth>el.clientWidth)).toBe(true);
  await tableScroll.evaluate(el=>{el.scrollLeft=el.scrollWidth;});
  expect(await tableScroll.evaluate(el=>el.scrollLeft)).toBeGreaterThan(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await divider.press('Enter');
  await expect(divider).toHaveAttribute('aria-valuenow','50');
  const choices = page.getByRole('group', {name:'Choices for question 1'});
  const firstChoice = await choices.locator('label').nth(0).boundingBox();
  const secondChoice = await choices.locator('label').nth(1).boundingBox();
  expect(secondChoice!.y).toBeGreaterThanOrEqual(firstChoice!.y+firstChoice!.height);
  await page.screenshot({ path: 'test-results/reading-formats-desktop.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(divider).toBeHidden();
  await expect(board.getByRole('combobox', { name: 'Answer 2', exact: true })).toHaveValue(matching);
  await page.screenshot({ path: 'test-results/reading-formats-mobile.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  await page.getByRole('combobox',{name:'Answer 2',exact:true}).selectOption({label:'B · A new building'});
  await page.getByRole('textbox',{name:'Answer 7',exact:true}).fill('magazines');
  await page.getByRole('button',{name:'Submit exam',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Submit exam',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Automatic score'})).toBeVisible();
  await expect(page.getByRole('region',{name:'Automatic results summary'}).getByText('5 / 7',{exact:true})).toBeVisible();
  const correct=page.getByLabel('Automatic result for question 1',{exact:true});
  await expect(correct.locator('.auto-answer-row.correct')).toContainText('✓');
  const wrong=page.getByLabel('Automatic result for question 2',{exact:true});
  await expect(wrong.locator('.auto-answer-row.incorrect')).toContainText('✗');
  await expect(wrong.locator('.auto-answer-row.incorrect')).toContainText('B · A new building');
  await expect(wrong.locator('.expected')).toContainText('A · Opening the library');
  await expect(page.getByLabel('Automatic result for question 7',{exact:true}).locator('.expected')).toContainText('books');
  await page.reload();
  await expect(page.getByLabel('Automatic result for question 7',{exact:true}).locator('.auto-answer-row.incorrect')).toContainText('magazines');
  await page.setViewportSize({width:1440,height:1000});
  await teacherLogin(page);
  await page.goto('/teacher/attempts/'+attemptId);
  const points=page.getByRole('spinbutton',{name:'Points',exact:true});
  await expect(points).toHaveCount(7);
  for (let i=0;i<7;i++) {
    await expect(points.nth(i)).toHaveValue(['1','0','1','1','1','1','0'][i]);
    await expect(points.nth(i)).toHaveAttribute('readonly','');
  }
  await page.getByLabel('Band score').fill('5');
  await page.getByPlaceholder('Share your overall feedback…').fill('Review the incorrect answers.');
  await page.getByRole('button',{name:'Save grading',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Grading saved');
  await page.getByRole('button',{name:'Publish result',exact:true}).click();
  await page.getByRole('dialog').getByRole('button',{name:'Publish result',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Results published');
  await page.goto('/teacher/attempts');
  await page.getByRole('row').filter({hasText:'Reading formats coverage'}).getByRole('button',{name:'Copy link',exact:true}).click();
  await expect(page.getByLabel('Session link',{exact:true})).toHaveValue(originalLink);
  await page.goto(originalLink);
  await expect(page).toHaveURL(new RegExp('/session/'+attemptId+'/results
});
test('Speaking Part 2 guest session prepares for 60 seconds and stops recording at 120', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['microphone'], { origin: 'http://127.0.0.1:8100' });
  await startGuest(page, 'Speaking practice');
  await page.getByRole('button', { name: 'Next section' }).click();
  await page.clock.install();
  await page.getByRole('button', { name: 'Start preparation' }).click();
  await expect(page.getByText('Preparation: 60 seconds remaining')).toBeVisible();
  await page.clock.runFor(60000);
  await expect(page.getByText('Preparation complete. You can record your answer.')).toBeVisible();
  const cue = page.locator('.question').first();
  // Use the real browser MediaRecorder with Chromium's fake microphone.
  // Probe capture separately so CI reports the underlying device/permission error.
  const captureError = await page.evaluate(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop());
      return null;
    } catch (cause) { return String(cause); }
  });
  expect(captureError, 'Chromium fake microphone capture').toBeNull();
  await cue.getByRole('button', { name: 'Record answer' }).click();
  await expect(cue.getByRole('button', { name: 'Stop recording' })).toBeVisible({ timeout: 10000 });
  await expect(cue.getByText('Recording your response…')).toBeVisible();
  await page.clock.runFor(119000);
  await expect(cue.getByText('119 / 120 seconds recorded')).toBeVisible();
  await page.clock.runFor(1000);
  await expect(cue.getByRole('button', { name: 'Stop recording' })).toHaveCount(0);
  await expect(cue.locator('audio')).toBeVisible();
});
test('Listening guest session loads its audio without requiring a login', async ({ page }) => {
  await startGuest(page, 'Listening practice');
  await expect
    .poll(() =>
      page
        .locator('audio')
        .first()
        .evaluate((audio: HTMLAudioElement) => audio.duration),
    )
    .toBeGreaterThan(10);
  await page.getByRole('textbox', { name: 'Answer 1', exact: true }).fill('library');
  await page.getByRole('button', { name: 'Save progress' }).click();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Answer 1', exact: true })).toHaveValue('library');
});

test('exam status segmented filter updates the exam list and supports narrow screens', async ({page}) => {
  await teacherLogin(page);
  await page.goto('/teacher/exams');
  const filters = page.getByRole('group', {name:'Filter exams by status'});
  await expect(filters.getByRole('button', {name:'All exams', exact:true})).toHaveAttribute('aria-pressed','true');
  await filters.getByRole('button', {name:'Drafts', exact:true}).click();
  await expect(filters.getByRole('button', {name:'Drafts', exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('row').filter({hasText:'Draft practice'})).toBeVisible();
  await filters.getByRole('button', {name:'Published', exact:true}).click();
  await expect(page.getByRole('row').filter({hasText:'Draft practice'})).toHaveCount(0);
  await page.setViewportSize({width:390,height:844});
  await expect(filters.getByRole('button', {name:'Unpublished', exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test('learner highlights support H R C D, survive reload and never intercept typing', async ({page})=>{
 const first=await startGuest(page,'Reading practice');
 const passage=page.getByRole('article',{name:'Reading passage'});
 const toolbar=page.getByRole('group',{name:'Text highlighting'});
 await expect(toolbar.getByRole('button',{name:'Highlight (H)',exact:true})).toBeEnabled();
 const select=async(locator,start,end)=>{
  await locator.evaluate((el,{start,end})=>{
   const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
   const node=walker.nextNode()!;
   const range=document.createRange();range.setStart(node,start);range.setEnd(node,end);
   const selection=window.getSelection()!;selection.removeAllRanges();selection.addRange(range);
  },{start,end});
 };
 const highlighted=()=>page.evaluate(()=>Array.from((CSS as any).highlights.get('ielts-learner-highlight')??[]).map((range:any)=>range.toString()));
 await select(passage.locator('.passage-text'),0,11);
 await page.keyboard.press('h');
 await expect(toolbar.getByRole('button',{name:'Highlight (H)',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect.poll(highlighted).toEqual(['The library']);
 await page.keyboard.press('d');
 await expect(toolbar.getByRole('button',{name:'Normal (D)',exact:true})).toHaveAttribute('aria-pressed','true');
 await select(passage.locator('.passage-text'),4,11);
 await page.keyboard.press('r');
 await expect.poll(highlighted).toEqual(['The ']);
 await page.keyboard.press('d');
 const prompt=page.locator('.question-label > span');
 await select(prompt,0,4);
 await toolbar.getByRole('button',{name:'Highlight (H)',exact:true}).click();
 await expect.poll(highlighted).toEqual(['The ','When']);
 await page.keyboard.press('h');
 await expect(toolbar.getByRole('button',{name:'Normal (D)',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.reload();
 await expect.poll(highlighted).toEqual(['The ','When']);
 const answer=page.getByRole('textbox',{name:'Answer 1',exact:true});
 await answer.focus();await page.keyboard.type('hrcd');
 await expect(answer).toHaveValue('hrcd');
 await expect.poll(highlighted).toEqual(['The ','When']);
 await page.getByRole('button',{name:'Save progress',exact:true}).click();
 await page.keyboard.press('c');
 await expect.poll(highlighted).toEqual([]);
 await page.reload();
 await expect(answer).toHaveValue('hrcd');
 await expect.poll(highlighted).toEqual([]);
 await select(passage.locator('.passage-text'),0,3);
 await page.keyboard.press('h');
 await expect.poll(highlighted).toEqual(['The']);
 await teacherLogin(page);
 const second=await enterGuest(page,await exportLink(page,'Reading practice'));
 expect(second).not.toBe(first);
 await expect(toolbar.getByRole('button',{name:'Highlight (H)',exact:true})).toBeEnabled();
 await expect.poll(highlighted).toEqual([]);
 await page.goto('/session/'+first);
 await expect.poll(highlighted).toEqual(['The']);
});

test('timed learner sees countdown and tab warning with persistent count', async ({page})=>{
 const id=await startGuest(page,'Timed exercise');
 const timer=page.getByLabel('Time remaining',{exact:true});
 await expect(timer).toBeVisible();
 await expect(timer).toHaveText(/00:0[01]:\d{2}/);
 const saveResponse=page.waitForResponse(r=>r.url().includes('/attempts/'+id+'/progress')&&r.request().method()==='PUT'&&r.ok());
 await page.evaluate(()=>{
  Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});
  document.dispatchEvent(new Event('visibilitychange'));
  Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});
  document.dispatchEvent(new Event('visibilitychange'));
 });
 await saveResponse;
 await expect(page.getByRole('alert').filter({hasText:'Tab switch recorded'})).toBeVisible();
 await expect(page.locator('.exam-tab-count')).toContainText('Tab switches: 1');
 await page.getByRole('button',{name:'Dismiss tab warning'}).click();
 await expect(page.getByRole('alert').filter({hasText:'Tab switch recorded'})).toHaveCount(0);
 await page.reload();
 await expect(page.locator('.exam-tab-count')).toContainText('Tab switches: 1');
 await expect(timer).toBeVisible();
 await page.getByRole('button',{name:'Submit exam',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Submit exam',exact:true}).click();
 await expect(page.locator('.session-integrity')).toContainText('Tab switches: 1');
});

test('teacher deletes exam and linked learner sessions with explicit confirmation',async({page})=>{
 await teacherLogin(page);
 await exportLink(page,'Reading practice');
 await exportLink(page,'Writing practice');
 const row=page.getByRole('row').filter({hasText:'Reading practice'});
 await row.getByRole('button',{name:'Delete exam',exact:true}).click();
 const dialog=page.getByRole('dialog');
 await expect(dialog).toContainText('permanently deleted');
 await expect(dialog).toContainText('1 associated learner session');
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(row).toBeVisible();
 await row.getByRole('button',{name:'Delete exam',exact:true}).click();
 await dialog.getByRole('button',{name:'Delete exam',exact:true}).click();
 await expect(row).toHaveCount(0);
 await expect(page.getByRole('row').filter({hasText:'Writing practice'})).toBeVisible();
 await page.goto('/teacher/attempts');
 await expect(page.getByRole('row').filter({hasText:'Reading practice'})).toHaveCount(0);
 await expect(page.getByRole('row').filter({hasText:'Writing practice'})).toHaveCount(1);
});

test('teacher can remove, undo and add a missing passage without losing other content',async({page})=>{
 await teacherLogin(page);await page.goto('/teacher/exams/new');
 await page.getByLabel('Exam title').fill('Restore section coverage');
 for(const skill of ['Listening','Writing','Speaking'])await page.locator('.skill-selector label').filter({hasText:skill}).getByRole('checkbox').uncheck();
 await page.getByRole('button',{name:'Add content',exact:true}).click();
 await page.getByRole('button',{name:'Passage 1',exact:true}).click();
 await page.getByLabel('Passage title',{exact:true}).fill('Keep original');
 await page.getByRole('button',{name:'Passage 2',exact:true}).click();
 await page.getByLabel('Passage title',{exact:true}).fill('Restore me');
 const remove=async()=>{await page.getByRole('button',{name:'Remove section',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Remove section',exact:true}).click();};
 await remove();await expect(page.getByRole('button',{name:'Add passage 2',exact:true})).toBeVisible();
 await page.getByLabel('Passage title',{exact:true}).fill('Keep edited');
 await page.getByRole('button',{name:'Undo remove',exact:true}).click();
 await expect(page.getByLabel('Passage title',{exact:true})).toHaveValue('Restore me');
 await remove();await page.getByRole('button',{name:'Add passage 2',exact:true}).click();
 await expect(page.getByLabel('Passage title',{exact:true})).toHaveValue('');
 await page.getByRole('button',{name:'Passage 1',exact:true}).click();
 await expect(page.getByLabel('Passage title',{exact:true})).toHaveValue('Keep edited');
 await expect(page.getByRole('button',{name:'Add passage 2',exact:true})).toHaveCount(0);
});

test('teacher applies global theme and it persists across teacher and learner routes',async({page})=>{
 await teacherLogin(page);await page.getByRole('link',{name:'Theme settings',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Website theme',exact:true})).toBeVisible();
 await page.getByRole('radio',{name:/Christmas/}).check();
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','basic');
 await page.getByRole('button',{name:'Apply theme',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 await expect(page.locator('.theme-banner')).toBeVisible();
 await expect(page.locator('.theme-sidebar-art')).toBeVisible();
 const sidebarArt=page.locator('.theme-sidebar-art');
 await expect(sidebarArt).toHaveCSS('position','absolute');
 await expect(sidebarArt).toHaveCSS('pointer-events','none');
 const sideBox=await page.locator('.app-shell>.sidebar').boundingBox();
 const artBox=await sidebarArt.boundingBox();
 const signOutBox=await page.getByRole('button',{name:'Sign out',exact:true}).boundingBox();
 expect(Math.abs(artBox!.x-sideBox!.x)).toBeLessThanOrEqual(2);
 expect(Math.abs(artBox!.width-sideBox!.width)).toBeLessThanOrEqual(2);
 expect(artBox!.y+artBox!.height).toBeGreaterThanOrEqual(signOutBox!.y+signOutBox!.height);
 await expect(page.getByRole('button',{name:'Sign out',exact:true})).toHaveCSS('z-index','1');
 await expect(page.locator('.theme-live-preview[data-preview-theme="christmas"]')).toBeVisible();
 // Check actual computed contrast rather than only the data-theme attribute.
 await expect(page.getByRole('link',{name:'Overview',exact:true})).toHaveCSS('color','rgb(255, 241, 219)');
 await expect(page.getByRole('link',{name:'Theme settings',exact:true})).toHaveCSS('color','rgb(116, 31, 51)');
 await expect(page.locator('.topbar .breadcrumb')).toHaveCSS('color','rgb(255, 244, 221)');
 await expect(page.locator('.sidebar .nav-caption')).toHaveCSS('color','rgb(235, 202, 152)');
 await expect(page.getByRole('button',{name:'Sign out',exact:true})).toHaveCSS('color','rgb(255, 241, 219)');
 await expect(page.locator('.theme-preview[data-preview-theme="christmas"] .theme-preview-sidebar')).toBeVisible();
 const particles=page.locator('body>.theme-particles');
 await expect(page.locator('.theme-particles')).toHaveCount(1);
 await expect(particles).toHaveCSS('position','fixed');
 const bounds=await particles.boundingBox();
 const viewport=page.viewportSize()!;
 expect(bounds).toEqual({x:0,y:0,width:viewport.width,height:viewport.height});
 await expect(page.locator('.theme-banner .theme-particles,.topbar .theme-particles,.sidebar .theme-particles')).toHaveCount(0);
 await expect(page.locator('.topbar .profile-group')).toHaveCSS('border-top-width','0px');
 await expect(page.locator('.topbar .profile-group')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 await expect(sidebarArt).toHaveCSS('background-size','100% 100%');
 await expect(particles).toBeVisible();
 await expect(particles).toHaveCSS('pointer-events','none');
 const motion=await particles.evaluate(el=>({duration:getComputedStyle(el,'::before').animationDuration,image:getComputedStyle(el,'::before').backgroundImage}));
 expect(motion.duration).toBe('30s');
 expect(motion.image).toContain('snow-particles.svg');
 await page.emulateMedia({reducedMotion:'reduce'});
 await expect(particles).toBeHidden();
 await page.emulateMedia({reducedMotion:'no-preference'});
 await expect(particles).toBeVisible();
 const hero=page.locator('.theme-banner-art');
 await expect(hero).toBeVisible();
 await expect(hero).toHaveCSS('object-fit','contain');
 await expect.poll(()=>hero.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
 const heroBox=await hero.boundingBox(),copyBox=await page.locator('.theme-banner-copy').boundingBox();
 expect(heroBox!.x).toBeGreaterThanOrEqual(copyBox!.x+copyBox!.width-1);
 await expect(page.locator('.theme-settings-layout')).toBeVisible();
 const artwork=await page.request.get('/themes/christmas/winter-night.svg');expect(artwork.ok()).toBe(true);
 await page.screenshot({path:'test-results/theme-christmas.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await expect(hero).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:'test-results/theme-christmas-mobile.png',fullPage:true});
 await page.setViewportSize({width:1440,height:1000});
 await page.reload();await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 await page.getByRole('radio',{name:/Halloween/}).check();await page.getByRole('button',{name:'Apply theme',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','halloween');
 await expect(page.locator('.theme-banner')).toBeHidden();
 await expect(particles).toBeHidden();
 await expect(page.locator('.theme-sidebar-art')).toBeHidden();
 await expect(page.locator('html')).toHaveAttribute('data-theme-layout','plain');
 const link=await exportLink(page,'Reading practice');await enterGuest(page,link);
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','halloween');
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.goto('/');await expect(page.locator('html')).toHaveAttribute('data-site-theme','halloween');
 await expect(page.locator('.default-study-art')).toBeVisible();
 await expect(page.locator('.theme-home-art')).toBeHidden();
 await page.setViewportSize({width:1440,height:1000});
 await teacherLogin(page);
 await page.goto('/teacher/settings');
 await page.getByRole('radio',{name:/Basic/}).check();
 await page.getByRole('button',{name:'Apply theme',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','basic');
 await expect(particles).toBeHidden();
 await expect(page.locator('html')).toHaveAttribute('data-theme-layout','plain');
 await expect(page.locator('.theme-banner')).toHaveCount(0);
 await expect(page.locator('.theme-sidebar-art')).toBeHidden();
 await expect(page.locator('.sidebar-note')).toBeVisible();
 await page.goto('/login');
 await expect(page.locator('.default-study-art')).toBeVisible();
 await expect(page.locator('.theme-auth-art')).toBeHidden();
});

test('Christmas learner invitation, login, timed workspace and results use readable seasonal colours',async({page})=>{
 await teacherLogin(page);
 await page.getByRole('link',{name:'Theme settings',exact:true}).click();
 await page.getByRole('radio',{name:/Christmas/}).check();
 await page.getByRole('button',{name:'Apply theme',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 const link=await exportLink(page,'Timed exercise');
 await page.goto('/login');
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 await expect(page.locator('.auth-story .brand b')).toHaveCSS('color','rgb(255, 244, 218)');
 await expect(page.locator('.auth-story')).toHaveCSS('background-image',/linear-gradient/);
 await expect(page.locator('.auth-story-content h1')).toHaveCSS('color','rgb(255, 244, 218)');
 await expect(page.locator('.auth-story-content h1 span')).toHaveCSS('color','rgb(241, 204, 130)');
 await expect(page.locator('.login-emblem')).toHaveCSS('color','rgb(143, 36, 57)');
 await page.goto(link);
 await expect(page.getByRole('heading',{name:'Timed exercise',exact:true})).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 await expect(page.locator('.auth-story')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 const art=page.locator('.theme-auth-art');
 await expect(art).toBeVisible();
 await expect(art).toHaveCSS('background-size','contain');
 await expect(art).toHaveCSS('background-image',/winter-night\.svg/);
 const artResponse=await page.request.get('/themes/christmas/winter-night.svg');expect(artResponse.ok()).toBe(true);
 await expect(page.locator('.auth-story-content>p')).toHaveCSS('color','rgb(242, 230, 205)');
 await page.screenshot({path:'test-results/christmas-learner-entry.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await expect(page.locator('.auth-story .brand')).toBeVisible();
 await expect(page.getByLabel('Full name',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:'test-results/christmas-learner-entry-mobile.png',fullPage:true});
 await page.setViewportSize({width:1440,height:1000});
 await enterGuest(page,link);
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 await expect(page.locator('.focus-layout .theme-particles')).toHaveCount(0);
 await expect(page.locator('body>.theme-particles')).toBeVisible();
 await expect(page.locator('.focus-header')).toHaveCSS('background-image',/header\.svg/);
 await expect(page.locator('.focus-sidebar .theme-sidebar-art')).toBeVisible();
 await expect(page.locator('.focus-sidebar .theme-sidebar-art')).toHaveCSS('background-image',/sidebar\.svg/);
 // The learner and teacher use the same edge-to-edge scene, not a contained image.
 const learnerArt=page.locator('.focus-sidebar .theme-sidebar-art');
 await expect(learnerArt).toHaveCSS('position','absolute');
 await expect(learnerArt).toHaveCSS('background-size','100% 100%');
 await expect(learnerArt).toHaveCSS('pointer-events','none');
 const expectFullBleed=async()=>{
  // Read all geometry in the same browser evaluation, so the mobile drawer's
  // translating animation cannot move the sidebar between measurements.
  await expect.poll(()=>learnerArt.evaluate(el=>{
   const sidebar=el.closest('.focus-sidebar')!.getBoundingClientRect();
   const art=el.getBoundingClientRect();
   const progress=el.closest('.focus-sidebar')!.querySelector('.workspace-progress')!.getBoundingClientRect();
   return Math.max(Math.abs(art.left-sidebar.left),Math.abs(art.right-sidebar.right),Math.max(0,progress.bottom-art.bottom));
  })).toBeLessThanOrEqual(2);
 };
 await expectFullBleed();
 await expect(page.getByRole('progressbar',{name:'Your progress'})).toBeVisible();
 await expect(page.locator('.focus-sidebar .workspace-progress')).toHaveCSS('z-index','1');
 await expect(page.locator('.focus-sidebar .question-navigation button.active')).toHaveCSS('color','rgb(116, 31, 51)');
 await expect(page.locator('.focus-brand')).toHaveCSS('color','rgb(255, 244, 221)');
 await expect(page.locator('.focus-brand')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 await expect(page.locator('.highlight-toolbar button[aria-keyshortcuts="D"]')).toHaveCSS('color','rgb(32, 92, 76)');
 await expect(page.getByLabel('Time remaining',{exact:true})).toHaveCSS('color','rgb(185, 28, 28)');
 await page.getByRole('textbox',{name:'Answer 1',exact:true}).fill('nine');
 const divider=page.locator('.reading-divider');
 const dividerBox=await divider.boundingBox();
 expect(dividerBox!.height).toBeLessThan(500);
 await page.screenshot({path:'test-results/christmas-learner-workspace.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:'test-results/christmas-learner-workspace-mobile.png',fullPage:true});
 await page.getByRole('button',{name:'Toggle exam navigation'}).click();
 await expect(page.locator('.focus-sidebar.open .theme-sidebar-art')).toBeVisible();
 // Wait for the drawer to reach the viewport edge before the final check.
 await expect.poll(()=>page.locator('.focus-sidebar.open').evaluate(el=>Math.abs(el.getBoundingClientRect().left))).toBeLessThanOrEqual(1);
 await expectFullBleed();
 await page.screenshot({path:'test-results/christmas-learner-sidebar-mobile.png',fullPage:true});
 await page.getByRole('button',{name:'Toggle exam navigation'}).click();
 await page.setViewportSize({width:1440,height:1000});
 await page.getByRole('button',{name:'Submit exam',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Submit exam',exact:true}).click();
 await expect(page.locator('.theme-result-greeting')).toBeVisible();
 await expect(page.locator('.theme-result-header-decorated')).toBeVisible();
 const resultHeader=page.locator('.theme-result-header-decorated');
 const resultArt=resultHeader.locator('img.theme-result-art');
 const resultBack=resultHeader.getByRole('link',{name:'Back to home',exact:true});
 await expect(resultBack).toBeVisible();
 await expect(resultBack).toHaveAttribute('href','/');
 await expect(page.getByRole('link',{name:'Back to home',exact:true})).toHaveCount(1);
 await expect(resultBack).toHaveCSS('color','rgb(255, 244, 216)');
 await expect(resultArt).toHaveAttribute('src',/winter-night\.svg$/);
 await expect(resultArt).toHaveCSS('object-fit','contain');
 await expect(resultArt).toHaveCSS('mask-image',/linear-gradient/);
 await expect.poll(()=>resultArt.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
 const resultGeometry=()=>resultHeader.evaluate(header=>{
  const copy=header.querySelector('.theme-result-copy')!.getBoundingClientRect();
  const art=header.querySelector('.theme-result-art')!.getBoundingClientRect();
  const link=header.querySelector('.back-link')!.getBoundingClientRect();
  const box=header.getBoundingClientRect();
  const content=header.parentElement!.querySelector('.review-layout')!.getBoundingClientRect();
  return {
   desktop:art.left>=copy.right-1,mobile:art.top>=copy.bottom-1,
   inside:link.left>=box.left&&link.top>=box.top&&link.right<=box.right&&link.bottom<=box.bottom,
   fullBleed:Math.abs(box.left)<=1&&Math.abs(box.top+window.scrollY)<=1&&Math.abs(box.right-document.documentElement.clientWidth)<=1,
   artAtRight:Math.abs(art.right-box.right)<=1,
   contentInset:content.left>=18&&content.right<=document.documentElement.clientWidth-18
  };
 });
 expect(await resultGeometry()).toMatchObject({desktop:true,inside:true,fullBleed:true,artAtRight:true,contentInset:true});
 await expect(resultHeader).toHaveCSS('border-top-left-radius','0px');
 await expect(page.locator('body>.theme-particles')).toBeVisible();
 await expect(page.locator('.theme-result-header-decorated .theme-particles')).toHaveCount(0);
 await expect(page.locator('.review-nav button.active')).toHaveCSS('color','rgb(116, 31, 51)');
 await page.screenshot({path:'test-results/christmas-learner-results.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 expect(await resultGeometry()).toMatchObject({mobile:true,inside:true,fullBleed:true,artAtRight:true,contentInset:true});
 await expect(resultBack).toBeVisible();
 await page.screenshot({path:'test-results/christmas-learner-results-mobile.png',fullPage:true});
});

test('cached Christmas theme is applied during a delayed workspace load',async({page})=>{
 await teacherLogin(page);
 await page.getByRole('link',{name:'Theme settings',exact:true}).click();
 await page.getByRole('radio',{name:/Christmas/}).check();
 await page.getByRole('button',{name:'Apply theme',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 let release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve});
 await page.route('**/api/v1/auth/me',async route=>{await gate;await route.fallback();});
 try{
  await page.reload({waitUntil:'domcontentloaded'});
  const loader=page.locator('.theme-page-content .themed-loading-panel');
  await expect(loader).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
  await expect(page.locator('body>.theme-particles')).toBeVisible();
  await expect(loader.locator('.themed-loading-art')).toBeVisible();
 await expect(loader.locator('.themed-loading-art')).toHaveCSS('background-image',/christmas\/loading\.svg/);
  await expect(loader.locator('.themed-spinner')).toHaveCSS('border-top-color','rgb(143, 36, 57)');
  await page.screenshot({path:'test-results/christmas-loading-workspace.png',fullPage:true});
 }finally{release();}
 await expect(page.getByRole('heading',{name:'Website theme',exact:true})).toBeVisible();
});
test('first visit waits neutrally for global theme, then applies server selection',async({page})=>{
 let release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve});
 await page.route('**/api/v1/settings/theme',async route=>{await gate;await route.fulfill({json:{theme:'christmas'}});});
 try{
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await expect(page.locator('html')).toHaveAttribute('data-theme-pending','true');
  await expect(page.locator('.theme-bootstrap-loader .themed-loading-panel')).toBeVisible();
  await expect(page.locator('.theme-page-content')).toBeHidden();
 }finally{release();}
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 await expect(page.locator('.theme-bootstrap-loader')).toBeHidden();
 await expect(page.getByRole('link',{name:'Teacher login',exact:true})).toBeVisible();
});

test('teacher copies existing invitation links without creating another attempt',async({page})=>{
 await teacherLogin(page);
 const original=await exportLink(page,'Reading practice');
 await page.goto('/teacher/attempts');
 const unused=page.getByRole('row').filter({hasText:'Invitation not started'});
 await expect(unused).toHaveCount(1);
 await unused.getByRole('button',{name:'Copy link',exact:true}).click();
 await expect(page.getByLabel('Session link',{exact:true})).toHaveValue(original);
 const id=await enterGuest(page,original);
 await page.getByRole('textbox',{name:'Answer 1',exact:true}).fill('nine');
 await page.getByRole('button',{name:'Save progress',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('Progress saved');
 await teacherLogin(page);
 await page.goto('/teacher/attempts');
 const row=page.getByRole('row').filter({hasText:'Minh Nguyen'});
 await expect(row).toHaveCount(1);
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('Clipboard unavailable');}}}));
 await row.getByRole('button',{name:'Copy link',exact:true}).click();
 const input=page.getByLabel('Session link',{exact:true});
 await expect(input).toHaveValue(original);
 await expect(page.getByText('Select the session link and copy it manually.',{exact:true})).toBeVisible();
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async(value:string)=>{sessionStorage.setItem('test-copied-link',value);}}}));
 await page.getByRole('button',{name:'Copy session link',exact:true}).click();
 await expect(page.getByText('Session link copied.',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>sessionStorage.getItem('test-copied-link'))).toBe(original);
 await page.getByRole('button',{name:'Close',exact:true}).click();
 await expect(input).toHaveCount(0);
 await expect(row).toHaveCount(1);
 await page.goto(original);
 await expect(page).toHaveURL(new RegExp('/session/'+id+'$'));
 await expect(page.getByRole('textbox',{name:'Answer 1',exact:true})).toHaveValue('nine');
 await page.getByRole('button',{name:'Submit exam',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Submit exam',exact:true}).click();
 await expect(page).toHaveURL(new RegExp('/session/'+id+'/results$'));
 await page.goto('/teacher/attempts');
 await row.getByRole('button',{name:'Copy link',exact:true}).click();
 await expect(input).toHaveValue(original);
 await page.goto(original);
 await expect(page).toHaveURL(new RegExp('/session/'+id+'/results$'));
 await page.goto('/');
 await page.evaluate(()=>{localStorage.clear();sessionStorage.clear();});
 await page.goto(original);
 await expect(page.getByText('This link has already been used.',{exact:false})).toBeVisible();
 await teacherLogin(page);
 await page.goto('/teacher/attempts');
 await row.getByRole('button',{name:'Copy link',exact:true}).click();
 await row.getByRole('button',{name:'Revoke access',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Revoke access',exact:true}).click();
 await expect(row).toContainText('Revoked');
 await expect(row.getByRole('button',{name:'Copy link',exact:true})).toHaveCount(0);
 await expect(input).toHaveCount(0);
 await page.goto(original);
 await expect(page.getByRole('alert').filter({hasText:'This invitation is unavailable'})).toBeVisible();
});
));
  await expect(page.getByRole('region',{name:'Automatic results summary'}).getByText('5 / 7',{exact:true})).toBeVisible();
  await expect(page.getByText('Review the incorrect answers.',{exact:true})).toBeVisible();
});
test('Speaking Part 2 guest session prepares for 60 seconds and stops recording at 120', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['microphone'], { origin: 'http://127.0.0.1:8100' });
  await startGuest(page, 'Speaking practice');
  await page.getByRole('button', { name: 'Next section' }).click();
  await page.clock.install();
  await page.getByRole('button', { name: 'Start preparation' }).click();
  await expect(page.getByText('Preparation: 60 seconds remaining')).toBeVisible();
  await page.clock.runFor(60000);
  await expect(page.getByText('Preparation complete. You can record your answer.')).toBeVisible();
  const cue = page.locator('.question').first();
  // Use the real browser MediaRecorder with Chromium's fake microphone.
  // Probe capture separately so CI reports the underlying device/permission error.
  const captureError = await page.evaluate(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(track => track.stop());
      return null;
    } catch (cause) { return String(cause); }
  });
  expect(captureError, 'Chromium fake microphone capture').toBeNull();
  await cue.getByRole('button', { name: 'Record answer' }).click();
  await expect(cue.getByRole('button', { name: 'Stop recording' })).toBeVisible({ timeout: 10000 });
  await expect(cue.getByText('Recording your response…')).toBeVisible();
  await page.clock.runFor(119000);
  await expect(cue.getByText('119 / 120 seconds recorded')).toBeVisible();
  await page.clock.runFor(1000);
  await expect(cue.getByRole('button', { name: 'Stop recording' })).toHaveCount(0);
  await expect(cue.locator('audio')).toBeVisible();
});
test('Listening guest session loads its audio without requiring a login', async ({ page }) => {
  await startGuest(page, 'Listening practice');
  await expect
    .poll(() =>
      page
        .locator('audio')
        .first()
        .evaluate((audio: HTMLAudioElement) => audio.duration),
    )
    .toBeGreaterThan(10);
  await page.getByRole('textbox', { name: 'Answer 1', exact: true }).fill('library');
  await page.getByRole('button', { name: 'Save progress' }).click();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Answer 1', exact: true })).toHaveValue('library');
});

test('exam status segmented filter updates the exam list and supports narrow screens', async ({page}) => {
  await teacherLogin(page);
  await page.goto('/teacher/exams');
  const filters = page.getByRole('group', {name:'Filter exams by status'});
  await expect(filters.getByRole('button', {name:'All exams', exact:true})).toHaveAttribute('aria-pressed','true');
  await filters.getByRole('button', {name:'Drafts', exact:true}).click();
  await expect(filters.getByRole('button', {name:'Drafts', exact:true})).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('row').filter({hasText:'Draft practice'})).toBeVisible();
  await filters.getByRole('button', {name:'Published', exact:true}).click();
  await expect(page.getByRole('row').filter({hasText:'Draft practice'})).toHaveCount(0);
  await page.setViewportSize({width:390,height:844});
  await expect(filters.getByRole('button', {name:'Unpublished', exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
});

test('learner highlights support H R C D, survive reload and never intercept typing', async ({page})=>{
 const first=await startGuest(page,'Reading practice');
 const passage=page.getByRole('article',{name:'Reading passage'});
 const toolbar=page.getByRole('group',{name:'Text highlighting'});
 await expect(toolbar.getByRole('button',{name:'Highlight (H)',exact:true})).toBeEnabled();
 const select=async(locator,start,end)=>{
  await locator.evaluate((el,{start,end})=>{
   const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
   const node=walker.nextNode()!;
   const range=document.createRange();range.setStart(node,start);range.setEnd(node,end);
   const selection=window.getSelection()!;selection.removeAllRanges();selection.addRange(range);
  },{start,end});
 };
 const highlighted=()=>page.evaluate(()=>Array.from((CSS as any).highlights.get('ielts-learner-highlight')??[]).map((range:any)=>range.toString()));
 await select(passage.locator('.passage-text'),0,11);
 await page.keyboard.press('h');
 await expect(toolbar.getByRole('button',{name:'Highlight (H)',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect.poll(highlighted).toEqual(['The library']);
 await page.keyboard.press('d');
 await expect(toolbar.getByRole('button',{name:'Normal (D)',exact:true})).toHaveAttribute('aria-pressed','true');
 await select(passage.locator('.passage-text'),4,11);
 await page.keyboard.press('r');
 await expect.poll(highlighted).toEqual(['The ']);
 await page.keyboard.press('d');
 const prompt=page.locator('.question-label > span');
 await select(prompt,0,4);
 await toolbar.getByRole('button',{name:'Highlight (H)',exact:true}).click();
 await expect.poll(highlighted).toEqual(['The ','When']);
 await page.keyboard.press('h');
 await expect(toolbar.getByRole('button',{name:'Normal (D)',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.reload();
 await expect.poll(highlighted).toEqual(['The ','When']);
 const answer=page.getByRole('textbox',{name:'Answer 1',exact:true});
 await answer.focus();await page.keyboard.type('hrcd');
 await expect(answer).toHaveValue('hrcd');
 await expect.poll(highlighted).toEqual(['The ','When']);
 await page.getByRole('button',{name:'Save progress',exact:true}).click();
 await page.keyboard.press('c');
 await expect.poll(highlighted).toEqual([]);
 await page.reload();
 await expect(answer).toHaveValue('hrcd');
 await expect.poll(highlighted).toEqual([]);
 await select(passage.locator('.passage-text'),0,3);
 await page.keyboard.press('h');
 await expect.poll(highlighted).toEqual(['The']);
 await teacherLogin(page);
 const second=await enterGuest(page,await exportLink(page,'Reading practice'));
 expect(second).not.toBe(first);
 await expect(toolbar.getByRole('button',{name:'Highlight (H)',exact:true})).toBeEnabled();
 await expect.poll(highlighted).toEqual([]);
 await page.goto('/session/'+first);
 await expect.poll(highlighted).toEqual(['The']);
});

test('timed learner sees countdown and tab warning with persistent count', async ({page})=>{
 const id=await startGuest(page,'Timed exercise');
 const timer=page.getByLabel('Time remaining',{exact:true});
 await expect(timer).toBeVisible();
 await expect(timer).toHaveText(/00:0[01]:\d{2}/);
 const saveResponse=page.waitForResponse(r=>r.url().includes('/attempts/'+id+'/progress')&&r.request().method()==='PUT'&&r.ok());
 await page.evaluate(()=>{
  Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});
  document.dispatchEvent(new Event('visibilitychange'));
  Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});
  document.dispatchEvent(new Event('visibilitychange'));
 });
 await saveResponse;
 await expect(page.getByRole('alert').filter({hasText:'Tab switch recorded'})).toBeVisible();
 await expect(page.locator('.exam-tab-count')).toContainText('Tab switches: 1');
 await page.getByRole('button',{name:'Dismiss tab warning'}).click();
 await expect(page.getByRole('alert').filter({hasText:'Tab switch recorded'})).toHaveCount(0);
 await page.reload();
 await expect(page.locator('.exam-tab-count')).toContainText('Tab switches: 1');
 await expect(timer).toBeVisible();
 await page.getByRole('button',{name:'Submit exam',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Submit exam',exact:true}).click();
 await expect(page.locator('.session-integrity')).toContainText('Tab switches: 1');
});

test('teacher deletes exam and linked learner sessions with explicit confirmation',async({page})=>{
 await teacherLogin(page);
 await exportLink(page,'Reading practice');
 await exportLink(page,'Writing practice');
 const row=page.getByRole('row').filter({hasText:'Reading practice'});
 await row.getByRole('button',{name:'Delete exam',exact:true}).click();
 const dialog=page.getByRole('dialog');
 await expect(dialog).toContainText('permanently deleted');
 await expect(dialog).toContainText('1 associated learner session');
 await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
 await expect(row).toBeVisible();
 await row.getByRole('button',{name:'Delete exam',exact:true}).click();
 await dialog.getByRole('button',{name:'Delete exam',exact:true}).click();
 await expect(row).toHaveCount(0);
 await expect(page.getByRole('row').filter({hasText:'Writing practice'})).toBeVisible();
 await page.goto('/teacher/attempts');
 await expect(page.getByRole('row').filter({hasText:'Reading practice'})).toHaveCount(0);
 await expect(page.getByRole('row').filter({hasText:'Writing practice'})).toHaveCount(1);
});

test('teacher can remove, undo and add a missing passage without losing other content',async({page})=>{
 await teacherLogin(page);await page.goto('/teacher/exams/new');
 await page.getByLabel('Exam title').fill('Restore section coverage');
 for(const skill of ['Listening','Writing','Speaking'])await page.locator('.skill-selector label').filter({hasText:skill}).getByRole('checkbox').uncheck();
 await page.getByRole('button',{name:'Add content',exact:true}).click();
 await page.getByRole('button',{name:'Passage 1',exact:true}).click();
 await page.getByLabel('Passage title',{exact:true}).fill('Keep original');
 await page.getByRole('button',{name:'Passage 2',exact:true}).click();
 await page.getByLabel('Passage title',{exact:true}).fill('Restore me');
 const remove=async()=>{await page.getByRole('button',{name:'Remove section',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Remove section',exact:true}).click();};
 await remove();await expect(page.getByRole('button',{name:'Add passage 2',exact:true})).toBeVisible();
 await page.getByLabel('Passage title',{exact:true}).fill('Keep edited');
 await page.getByRole('button',{name:'Undo remove',exact:true}).click();
 await expect(page.getByLabel('Passage title',{exact:true})).toHaveValue('Restore me');
 await remove();await page.getByRole('button',{name:'Add passage 2',exact:true}).click();
 await expect(page.getByLabel('Passage title',{exact:true})).toHaveValue('');
 await page.getByRole('button',{name:'Passage 1',exact:true}).click();
 await expect(page.getByLabel('Passage title',{exact:true})).toHaveValue('Keep edited');
 await expect(page.getByRole('button',{name:'Add passage 2',exact:true})).toHaveCount(0);
});

test('teacher applies global theme and it persists across teacher and learner routes',async({page})=>{
 await teacherLogin(page);await page.getByRole('link',{name:'Theme settings',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Website theme',exact:true})).toBeVisible();
 await page.getByRole('radio',{name:/Christmas/}).check();
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','basic');
 await page.getByRole('button',{name:'Apply theme',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 await expect(page.locator('.theme-banner')).toBeVisible();
 await expect(page.locator('.theme-sidebar-art')).toBeVisible();
 const sidebarArt=page.locator('.theme-sidebar-art');
 await expect(sidebarArt).toHaveCSS('position','absolute');
 await expect(sidebarArt).toHaveCSS('pointer-events','none');
 const sideBox=await page.locator('.app-shell>.sidebar').boundingBox();
 const artBox=await sidebarArt.boundingBox();
 const signOutBox=await page.getByRole('button',{name:'Sign out',exact:true}).boundingBox();
 expect(Math.abs(artBox!.x-sideBox!.x)).toBeLessThanOrEqual(2);
 expect(Math.abs(artBox!.width-sideBox!.width)).toBeLessThanOrEqual(2);
 expect(artBox!.y+artBox!.height).toBeGreaterThanOrEqual(signOutBox!.y+signOutBox!.height);
 await expect(page.getByRole('button',{name:'Sign out',exact:true})).toHaveCSS('z-index','1');
 await expect(page.locator('.theme-live-preview[data-preview-theme="christmas"]')).toBeVisible();
 // Check actual computed contrast rather than only the data-theme attribute.
 await expect(page.getByRole('link',{name:'Overview',exact:true})).toHaveCSS('color','rgb(255, 241, 219)');
 await expect(page.getByRole('link',{name:'Theme settings',exact:true})).toHaveCSS('color','rgb(116, 31, 51)');
 await expect(page.locator('.topbar .breadcrumb')).toHaveCSS('color','rgb(255, 244, 221)');
 await expect(page.locator('.sidebar .nav-caption')).toHaveCSS('color','rgb(235, 202, 152)');
 await expect(page.getByRole('button',{name:'Sign out',exact:true})).toHaveCSS('color','rgb(255, 241, 219)');
 await expect(page.locator('.theme-preview[data-preview-theme="christmas"] .theme-preview-sidebar')).toBeVisible();
 const particles=page.locator('body>.theme-particles');
 await expect(page.locator('.theme-particles')).toHaveCount(1);
 await expect(particles).toHaveCSS('position','fixed');
 const bounds=await particles.boundingBox();
 const viewport=page.viewportSize()!;
 expect(bounds).toEqual({x:0,y:0,width:viewport.width,height:viewport.height});
 await expect(page.locator('.theme-banner .theme-particles,.topbar .theme-particles,.sidebar .theme-particles')).toHaveCount(0);
 await expect(page.locator('.topbar .profile-group')).toHaveCSS('border-top-width','0px');
 await expect(page.locator('.topbar .profile-group')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 await expect(sidebarArt).toHaveCSS('background-size','100% 100%');
 await expect(particles).toBeVisible();
 await expect(particles).toHaveCSS('pointer-events','none');
 const motion=await particles.evaluate(el=>({duration:getComputedStyle(el,'::before').animationDuration,image:getComputedStyle(el,'::before').backgroundImage}));
 expect(motion.duration).toBe('30s');
 expect(motion.image).toContain('snow-particles.svg');
 await page.emulateMedia({reducedMotion:'reduce'});
 await expect(particles).toBeHidden();
 await page.emulateMedia({reducedMotion:'no-preference'});
 await expect(particles).toBeVisible();
 const hero=page.locator('.theme-banner-art');
 await expect(hero).toBeVisible();
 await expect(hero).toHaveCSS('object-fit','contain');
 await expect.poll(()=>hero.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
 const heroBox=await hero.boundingBox(),copyBox=await page.locator('.theme-banner-copy').boundingBox();
 expect(heroBox!.x).toBeGreaterThanOrEqual(copyBox!.x+copyBox!.width-1);
 await expect(page.locator('.theme-settings-layout')).toBeVisible();
 const artwork=await page.request.get('/themes/christmas/winter-night.svg');expect(artwork.ok()).toBe(true);
 await page.screenshot({path:'test-results/theme-christmas.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await expect(hero).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:'test-results/theme-christmas-mobile.png',fullPage:true});
 await page.setViewportSize({width:1440,height:1000});
 await page.reload();await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 await page.getByRole('radio',{name:/Halloween/}).check();await page.getByRole('button',{name:'Apply theme',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','halloween');
 await expect(page.locator('.theme-banner')).toBeHidden();
 await expect(particles).toBeHidden();
 await expect(page.locator('.theme-sidebar-art')).toBeHidden();
 await expect(page.locator('html')).toHaveAttribute('data-theme-layout','plain');
 const link=await exportLink(page,'Reading practice');await enterGuest(page,link);
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','halloween');
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.goto('/');await expect(page.locator('html')).toHaveAttribute('data-site-theme','halloween');
 await expect(page.locator('.default-study-art')).toBeVisible();
 await expect(page.locator('.theme-home-art')).toBeHidden();
 await page.setViewportSize({width:1440,height:1000});
 await teacherLogin(page);
 await page.goto('/teacher/settings');
 await page.getByRole('radio',{name:/Basic/}).check();
 await page.getByRole('button',{name:'Apply theme',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','basic');
 await expect(particles).toBeHidden();
 await expect(page.locator('html')).toHaveAttribute('data-theme-layout','plain');
 await expect(page.locator('.theme-banner')).toHaveCount(0);
 await expect(page.locator('.theme-sidebar-art')).toBeHidden();
 await expect(page.locator('.sidebar-note')).toBeVisible();
 await page.goto('/login');
 await expect(page.locator('.default-study-art')).toBeVisible();
 await expect(page.locator('.theme-auth-art')).toBeHidden();
});

test('Christmas learner invitation, login, timed workspace and results use readable seasonal colours',async({page})=>{
 await teacherLogin(page);
 await page.getByRole('link',{name:'Theme settings',exact:true}).click();
 await page.getByRole('radio',{name:/Christmas/}).check();
 await page.getByRole('button',{name:'Apply theme',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 const link=await exportLink(page,'Timed exercise');
 await page.goto('/login');
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 await expect(page.locator('.auth-story .brand b')).toHaveCSS('color','rgb(255, 244, 218)');
 await expect(page.locator('.auth-story')).toHaveCSS('background-image',/linear-gradient/);
 await expect(page.locator('.auth-story-content h1')).toHaveCSS('color','rgb(255, 244, 218)');
 await expect(page.locator('.auth-story-content h1 span')).toHaveCSS('color','rgb(241, 204, 130)');
 await expect(page.locator('.login-emblem')).toHaveCSS('color','rgb(143, 36, 57)');
 await page.goto(link);
 await expect(page.getByRole('heading',{name:'Timed exercise',exact:true})).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 await expect(page.locator('.auth-story')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 const art=page.locator('.theme-auth-art');
 await expect(art).toBeVisible();
 await expect(art).toHaveCSS('background-size','contain');
 await expect(art).toHaveCSS('background-image',/winter-night\.svg/);
 const artResponse=await page.request.get('/themes/christmas/winter-night.svg');expect(artResponse.ok()).toBe(true);
 await expect(page.locator('.auth-story-content>p')).toHaveCSS('color','rgb(242, 230, 205)');
 await page.screenshot({path:'test-results/christmas-learner-entry.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 await expect(page.locator('.auth-story .brand')).toBeVisible();
 await expect(page.getByLabel('Full name',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:'test-results/christmas-learner-entry-mobile.png',fullPage:true});
 await page.setViewportSize({width:1440,height:1000});
 await enterGuest(page,link);
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 await expect(page.locator('.focus-layout .theme-particles')).toHaveCount(0);
 await expect(page.locator('body>.theme-particles')).toBeVisible();
 await expect(page.locator('.focus-header')).toHaveCSS('background-image',/header\.svg/);
 await expect(page.locator('.focus-sidebar .theme-sidebar-art')).toBeVisible();
 await expect(page.locator('.focus-sidebar .theme-sidebar-art')).toHaveCSS('background-image',/sidebar\.svg/);
 // The learner and teacher use the same edge-to-edge scene, not a contained image.
 const learnerArt=page.locator('.focus-sidebar .theme-sidebar-art');
 await expect(learnerArt).toHaveCSS('position','absolute');
 await expect(learnerArt).toHaveCSS('background-size','100% 100%');
 await expect(learnerArt).toHaveCSS('pointer-events','none');
 const expectFullBleed=async()=>{
  // Read all geometry in the same browser evaluation, so the mobile drawer's
  // translating animation cannot move the sidebar between measurements.
  await expect.poll(()=>learnerArt.evaluate(el=>{
   const sidebar=el.closest('.focus-sidebar')!.getBoundingClientRect();
   const art=el.getBoundingClientRect();
   const progress=el.closest('.focus-sidebar')!.querySelector('.workspace-progress')!.getBoundingClientRect();
   return Math.max(Math.abs(art.left-sidebar.left),Math.abs(art.right-sidebar.right),Math.max(0,progress.bottom-art.bottom));
  })).toBeLessThanOrEqual(2);
 };
 await expectFullBleed();
 await expect(page.getByRole('progressbar',{name:'Your progress'})).toBeVisible();
 await expect(page.locator('.focus-sidebar .workspace-progress')).toHaveCSS('z-index','1');
 await expect(page.locator('.focus-sidebar .question-navigation button.active')).toHaveCSS('color','rgb(116, 31, 51)');
 await expect(page.locator('.focus-brand')).toHaveCSS('color','rgb(255, 244, 221)');
 await expect(page.locator('.focus-brand')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 await expect(page.locator('.highlight-toolbar button[aria-keyshortcuts="D"]')).toHaveCSS('color','rgb(32, 92, 76)');
 await expect(page.getByLabel('Time remaining',{exact:true})).toHaveCSS('color','rgb(185, 28, 28)');
 await page.getByRole('textbox',{name:'Answer 1',exact:true}).fill('nine');
 const divider=page.locator('.reading-divider');
 const dividerBox=await divider.boundingBox();
 expect(dividerBox!.height).toBeLessThan(500);
 await page.screenshot({path:'test-results/christmas-learner-workspace.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:'test-results/christmas-learner-workspace-mobile.png',fullPage:true});
 await page.getByRole('button',{name:'Toggle exam navigation'}).click();
 await expect(page.locator('.focus-sidebar.open .theme-sidebar-art')).toBeVisible();
 // Wait for the drawer to reach the viewport edge before the final check.
 await expect.poll(()=>page.locator('.focus-sidebar.open').evaluate(el=>Math.abs(el.getBoundingClientRect().left))).toBeLessThanOrEqual(1);
 await expectFullBleed();
 await page.screenshot({path:'test-results/christmas-learner-sidebar-mobile.png',fullPage:true});
 await page.getByRole('button',{name:'Toggle exam navigation'}).click();
 await page.setViewportSize({width:1440,height:1000});
 await page.getByRole('button',{name:'Submit exam',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Submit exam',exact:true}).click();
 await expect(page.locator('.theme-result-greeting')).toBeVisible();
 await expect(page.locator('.theme-result-header-decorated')).toBeVisible();
 const resultHeader=page.locator('.theme-result-header-decorated');
 const resultArt=resultHeader.locator('img.theme-result-art');
 const resultBack=resultHeader.getByRole('link',{name:'Back to home',exact:true});
 await expect(resultBack).toBeVisible();
 await expect(resultBack).toHaveAttribute('href','/');
 await expect(page.getByRole('link',{name:'Back to home',exact:true})).toHaveCount(1);
 await expect(resultBack).toHaveCSS('color','rgb(255, 244, 216)');
 await expect(resultArt).toHaveAttribute('src',/winter-night\.svg$/);
 await expect(resultArt).toHaveCSS('object-fit','contain');
 await expect(resultArt).toHaveCSS('mask-image',/linear-gradient/);
 await expect.poll(()=>resultArt.evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBe(true);
 const resultGeometry=()=>resultHeader.evaluate(header=>{
  const copy=header.querySelector('.theme-result-copy')!.getBoundingClientRect();
  const art=header.querySelector('.theme-result-art')!.getBoundingClientRect();
  const link=header.querySelector('.back-link')!.getBoundingClientRect();
  const box=header.getBoundingClientRect();
  const content=header.parentElement!.querySelector('.review-layout')!.getBoundingClientRect();
  return {
   desktop:art.left>=copy.right-1,mobile:art.top>=copy.bottom-1,
   inside:link.left>=box.left&&link.top>=box.top&&link.right<=box.right&&link.bottom<=box.bottom,
   fullBleed:Math.abs(box.left)<=1&&Math.abs(box.top+window.scrollY)<=1&&Math.abs(box.right-document.documentElement.clientWidth)<=1,
   artAtRight:Math.abs(art.right-box.right)<=1,
   contentInset:content.left>=18&&content.right<=document.documentElement.clientWidth-18
  };
 });
 expect(await resultGeometry()).toMatchObject({desktop:true,inside:true,fullBleed:true,artAtRight:true,contentInset:true});
 await expect(resultHeader).toHaveCSS('border-top-left-radius','0px');
 await expect(page.locator('body>.theme-particles')).toBeVisible();
 await expect(page.locator('.theme-result-header-decorated .theme-particles')).toHaveCount(0);
 await expect(page.locator('.review-nav button.active')).toHaveCSS('color','rgb(116, 31, 51)');
 await page.screenshot({path:'test-results/christmas-learner-results.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 expect(await resultGeometry()).toMatchObject({mobile:true,inside:true,fullBleed:true,artAtRight:true,contentInset:true});
 await expect(resultBack).toBeVisible();
 await page.screenshot({path:'test-results/christmas-learner-results-mobile.png',fullPage:true});
});

test('cached Christmas theme is applied during a delayed workspace load',async({page})=>{
 await teacherLogin(page);
 await page.getByRole('link',{name:'Theme settings',exact:true}).click();
 await page.getByRole('radio',{name:/Christmas/}).check();
 await page.getByRole('button',{name:'Apply theme',exact:true}).click();
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 let release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve});
 await page.route('**/api/v1/auth/me',async route=>{await gate;await route.fallback();});
 try{
  await page.reload({waitUntil:'domcontentloaded'});
  const loader=page.locator('.theme-page-content .themed-loading-panel');
  await expect(loader).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
  await expect(page.locator('body>.theme-particles')).toBeVisible();
  await expect(loader.locator('.themed-loading-art')).toBeVisible();
 await expect(loader.locator('.themed-loading-art')).toHaveCSS('background-image',/christmas\/loading\.svg/);
  await expect(loader.locator('.themed-spinner')).toHaveCSS('border-top-color','rgb(143, 36, 57)');
  await page.screenshot({path:'test-results/christmas-loading-workspace.png',fullPage:true});
 }finally{release();}
 await expect(page.getByRole('heading',{name:'Website theme',exact:true})).toBeVisible();
});
test('first visit waits neutrally for global theme, then applies server selection',async({page})=>{
 let release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve});
 await page.route('**/api/v1/settings/theme',async route=>{await gate;await route.fulfill({json:{theme:'christmas'}});});
 try{
  await page.goto('/',{waitUntil:'domcontentloaded'});
  await expect(page.locator('html')).toHaveAttribute('data-theme-pending','true');
  await expect(page.locator('.theme-bootstrap-loader .themed-loading-panel')).toBeVisible();
  await expect(page.locator('.theme-page-content')).toBeHidden();
 }finally{release();}
 await expect(page.locator('html')).toHaveAttribute('data-site-theme','christmas');
 await expect(page.locator('.theme-bootstrap-loader')).toBeHidden();
 await expect(page.getByRole('link',{name:'Teacher login',exact:true})).toBeVisible();
});

test('teacher copies existing invitation links without creating another attempt',async({page})=>{
 await teacherLogin(page);
 const original=await exportLink(page,'Reading practice');
 await page.goto('/teacher/attempts');
 const unused=page.getByRole('row').filter({hasText:'Invitation not started'});
 await expect(unused).toHaveCount(1);
 await unused.getByRole('button',{name:'Copy link',exact:true}).click();
 await expect(page.getByLabel('Session link',{exact:true})).toHaveValue(original);
 const id=await enterGuest(page,original);
 await page.getByRole('textbox',{name:'Answer 1',exact:true}).fill('nine');
 await page.getByRole('button',{name:'Save progress',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('Progress saved');
 await teacherLogin(page);
 await page.goto('/teacher/attempts');
 const row=page.getByRole('row').filter({hasText:'Minh Nguyen'});
 await expect(row).toHaveCount(1);
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw new Error('Clipboard unavailable');}}}));
 await row.getByRole('button',{name:'Copy link',exact:true}).click();
 const input=page.getByLabel('Session link',{exact:true});
 await expect(input).toHaveValue(original);
 await expect(page.getByText('Select the session link and copy it manually.',{exact:true})).toBeVisible();
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async(value:string)=>{sessionStorage.setItem('test-copied-link',value);}}}));
 await page.getByRole('button',{name:'Copy session link',exact:true}).click();
 await expect(page.getByText('Session link copied.',{exact:true})).toBeVisible();
 expect(await page.evaluate(()=>sessionStorage.getItem('test-copied-link'))).toBe(original);
 await page.getByRole('button',{name:'Close',exact:true}).click();
 await expect(input).toHaveCount(0);
 await expect(row).toHaveCount(1);
 await page.goto(original);
 await expect(page).toHaveURL(new RegExp('/session/'+id+'$'));
 await expect(page.getByRole('textbox',{name:'Answer 1',exact:true})).toHaveValue('nine');
 await page.getByRole('button',{name:'Submit exam',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Submit exam',exact:true}).click();
 await expect(page).toHaveURL(new RegExp('/session/'+id+'/results$'));
 await page.goto('/teacher/attempts');
 await row.getByRole('button',{name:'Copy link',exact:true}).click();
 await expect(input).toHaveValue(original);
 await page.goto(original);
 await expect(page).toHaveURL(new RegExp('/session/'+id+'/results$'));
 await page.goto('/');
 await page.evaluate(()=>{localStorage.clear();sessionStorage.clear();});
 await page.goto(original);
 await expect(page.getByText('This link has already been used.',{exact:false})).toBeVisible();
 await teacherLogin(page);
 await page.goto('/teacher/attempts');
 await row.getByRole('button',{name:'Copy link',exact:true}).click();
 await row.getByRole('button',{name:'Revoke access',exact:true}).click();
 await page.getByRole('dialog').getByRole('button',{name:'Revoke access',exact:true}).click();
 await expect(row).toContainText('Revoked');
 await expect(row.getByRole('button',{name:'Copy link',exact:true})).toHaveCount(0);
 await expect(input).toHaveCount(0);
 await page.goto(original);
 await expect(page.getByRole('alert').filter({hasText:'This invitation is unavailable'})).toBeVisible();
});
