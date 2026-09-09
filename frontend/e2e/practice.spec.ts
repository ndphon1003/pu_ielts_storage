import { test, expect, Page } from '@playwright/test';

async function demo(page: Page, role: 'student' | 'teacher') {
  await page.goto('/login');
  await page.getByRole('button', { name: `I'm a ${role}` }).click();
  await expect(page).toHaveURL(new RegExp(`/${role}/dashboard$`));
}

test('landing, role navigation, and responsive pages', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Practice IELTS');
  await page.screenshot({
    path: 'test-results/landing-desktop.png',
    fullPage: true,
    animations: 'disabled',
  });
  await demo(page, 'student');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.screenshot({
    path: 'test-results/student-dashboard.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.goto('/teacher/exams');
  await expect(page).toHaveURL(/\/student\/dashboard$/);
  await page.goto('/student/results/attempt-5');
  await expect(page.getByText('Attempt not found')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ['/', '/login', '/student/dashboard', '/student/exams', '/student/attempts']) {
    await page.goto(path);
    await expect(page.locator('app-root')).not.toBeEmpty();
    if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1))
      console.log(
        path,
        await page.evaluate(() =>
          [...document.querySelectorAll('*')]
            .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
            .map((el) => ({
              tag: el.tagName,
              class: el.className,
              right: el.getBoundingClientRect().right,
            }))
            .slice(0, 12),
        ),
      );
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
      .toBe(true);
  }
  await page.screenshot({
    path: 'test-results/history-mobile.png',
    fullPage: true,
    animations: 'disabled',
  });
  expect(errors).toEqual([]);
});

test('save and reload an answer, submit, save private grading, publish and review', async ({
  page,
}) => {
  await demo(page, 'student');
  await page.goto('/student/exams');
  const card = page.locator('app-exam-card').filter({ hasText: 'Reading Focus' });
  await card.getByRole('button', { name: /Continue/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Reading');
  await page.locator('app-question').first().getByRole('radio').first().check();
  await page.getByRole('button', { name: 'Save progress' }).click();
  await page.reload();
  await expect(page.locator('app-question').first().getByRole('radio').first()).toBeChecked();
  await page.screenshot({
    path: 'test-results/reading-workspace.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Submit exam' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Submit exam' }).click();
  await expect(page).toHaveURL(/\/student\/results\/attempt-1$/);
  await expect(page.getByRole('heading', { name: 'Your submission.' })).toBeVisible();
  await demo(page, 'teacher');
  await page.goto('/teacher/attempts/attempt-1');
  await page.getByRole('spinbutton', { name: 'Band score' }).fill('7');
  await page
    .getByPlaceholder('Share your overall feedback…')
    .fill('Well organised. Support your answers with details from the passage.');
  await page.getByRole('button', { name: 'Save grading' }).click();
  await expect(
    page.getByText('Grading saved. It is not visible to the student yet.'),
  ).toBeVisible();
  await demo(page, 'student');
  await page.goto('/student/results/attempt-1');
  await expect(page.getByText('Well organised.', { exact: false })).toHaveCount(0);
  await demo(page, 'teacher');
  await page.goto('/teacher/attempts/attempt-1');
  await expect(page.getByRole('spinbutton', { name: 'Band score' })).toHaveValue('7');
  await page.screenshot({
    path: 'test-results/teacher-grading.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Publish result' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Publish result' }).click();
  await expect(
    page.getByText('Results published. Your student can now view your feedback.'),
  ).toBeVisible();
  await demo(page, 'student');
  await page.goto('/student/results/attempt-1');
  await expect(page.getByText('Your results & feedback', { exact: false })).toBeVisible();
  await expect(page.getByText('Well organised.', { exact: false })).toBeVisible();
});

test('teacher creates and publishes a writing exam with an image, student completes it', async ({
  page,
}) => {
  await demo(page, 'teacher');
  await page.goto('/teacher/exams');
  await page.getByRole('link', { name: 'Create exam', exact: true }).click();
  await page.getByLabel('Exam title').fill('Writing · A greener city');
  await page
    .getByLabel('Description')
    .fill('Describe the chart and discuss sustainable transport.');
  for (const skill of ['Listening', 'Reading', 'Speaking'])
    await page
      .locator('.skill-selector label')
      .filter({ hasText: skill })
      .getByRole('checkbox')
      .uncheck();
  await page.screenshot({
    path: 'test-results/teacher-create-exam.png',
    fullPage: true,
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Add content', exact: true }).click();
  await page
    .getByLabel('Task prompt')
    .fill('Summarise the main features of the chart. Write at least 150 words.');
  await page.locator('app-file-uploader input').setInputFiles({
    name: 'chart.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ1sAAAAASUVORK5CYII=',
      'base64',
    ),
  });
  await expect(page.getByAltText('Uploaded task image')).toBeVisible();
  await page.getByRole('button', { name: 'Task 2', exact: true }).click();
  await page
    .getByLabel('Task prompt')
    .fill('Should cities invest more in public transport? Give reasons and examples.');
  await page.getByRole('button', { name: 'Preview exam', exact: true }).click();
  await page.getByRole('button', { name: 'Continue to publish' }).click();
  await page.getByRole('button', { name: 'Publish exam', exact: true }).click();
  await expect(page).toHaveURL(/\/teacher\/exams$/);
  await expect(page.getByRole('row').filter({ hasText: 'Writing · A greener city' })).toContainText(
    'Published',
  );
  await demo(page, 'student');
  await page.goto('/student/exams');
  await page
    .locator('app-exam-card')
    .filter({ hasText: 'Writing · A greener city' })
    .getByRole('button')
    .click();
  await expect(page.getByAltText('Task illustration')).toBeVisible();
  await page
    .getByRole('textbox', { name: 'Writing response for Task 1' })
    .fill('The chart shows a steady increase over the period.');
  await page.getByRole('button', { name: 'Next section' }).click();
  await page
    .getByRole('textbox', { name: 'Writing response for Task 2' })
    .fill('Public transport can make cities healthier and more accessible.');
  await page.getByRole('button', { name: 'Submit exam', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Submit exam' }).click();
  await expect(
    page.getByText('Public transport can make cities healthier and more accessible.'),
  ).toBeVisible();
});

test('listening audio loads and uploaded speaking responses survive a reload', async ({ page }) => {
  await demo(page, 'student');
  await page.goto('/student/exams');
  await page
    .locator('app-exam-card')
    .filter({ hasText: 'Listening · Campus Life' })
    .getByRole('button')
    .click();
  await expect
    .poll(() =>
      page
        .locator('audio')
        .first()
        .evaluate((audio: HTMLAudioElement) => audio.duration),
    )
    .toBeGreaterThan(10);
  await page.goto('/student/exams');
  await page
    .locator('app-exam-card')
    .filter({ hasText: 'Speaking · Places & Experiences' })
    .getByRole('button')
    .click();
  // A prior submitted demo response opens its submission; start another practice from there.
  await expect(page).toHaveURL(/\/student\/results\/attempt-3$/);
  await page.getByRole('button', { name: 'Practise again' }).click();
  await page
    .locator('app-question')
    .first()
    .locator('input[type=file]')
    .setInputFiles('public/audio/listening-part-1.wav');
  await expect(page.locator('app-question').first().locator('audio')).toBeVisible();
  await page.getByRole('button', { name: 'Save progress' }).click();
  await page.reload();
  await expect
    .poll(() =>
      page
        .locator('app-question')
        .first()
        .locator('audio')
        .evaluate((audio: HTMLAudioElement) => audio.duration),
    )
    .toBeGreaterThan(10);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: 'test-results/speaking-mobile.png',
    fullPage: true,
    animations: 'disabled',
  });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))
    .toBe(true);
});

test('speaking recording is saved and navigation waits for the recording', async ({
  page,
  context,
}) => {
  // Chromium supplies a synthetic microphone; this test never uses the real microphone.
  await context.grantPermissions(['microphone'], { origin: 'http://127.0.0.1:4200' });
  await demo(page, 'student');
  await page.goto('/student/results/attempt-3');
  await page.getByRole('button', { name: 'Practise again' }).click();
  await page.locator('app-question').first().getByRole('button', { name: 'Record answer' }).click();
  await expect(page.getByText('Recording your response…')).toBeVisible();
  await page.getByRole('button', { name: 'Next section' }).click();
  await expect(
    page.getByText('Stop your recording and wait for it to save before leaving this section.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Stop recording' }).click();
  await expect(page.locator('app-question').first().locator('audio')).toBeVisible();
  await page.getByRole('button', { name: 'Save progress' }).click();
  await page.reload();
  await expect(page.locator('app-question').first().locator('audio')).toBeVisible();
});
