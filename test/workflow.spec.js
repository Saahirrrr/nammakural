import { test, expect } from '@playwright/test';

async function useSample(page, language) {
  await page.getByRole('link', { name: 'Report an issue' }).click();
  await page.getByLabel('Language').selectOption(language);
  await page.getByRole('button', { name: 'Use sample transcript', exact: true }).click();
  await page.getByRole('button', { name: 'Review report' }).click();
}

async function confirm(page) {
  await page.getByRole('checkbox', { name: /I confirm/ }).check();
  await page.getByRole('button', { name: 'Confirm and save' }).click();
  await expect(page.getByRole('heading', { name: 'Your report has a reference' })).toBeVisible();
  return page.locator('.detail .mono').innerText();
}

test('Tamil and Hindi reports link, resolve, and reopen as a potential recurrence', async ({ page }) => {
  await page.goto('/');
  await useSample(page, 'ta-IN');
  await expect(page.getByLabel('Location or landmark')).toHaveValue('தாமரை நகர் பேருந்து நிறுத்தம்');
  await page.getByRole('button', { name: 'Confirm and save' }).click();
  await expect(page.getByRole('heading', { name: 'Review your report' })).toBeVisible();
  const first = await confirm(page);
  await useSample(page, 'hi-IN');
  const second = await confirm(page);
  expect(first).not.toEqual(second);
  await page.getByRole('link', { name: /Civic Pulse/ }).click();
  await expect(page.locator('.linked-reports article')).toHaveCount(2);
  const issueId = await page.locator('.issue-detail .mono').first().innerText();
  await expect(page.locator('.match').last()).toContainText('Match score 96/100');
  await expect(page.locator('.match').last()).toContainText('Same specific landmark');
  await page.getByLabel('Status', { exact: true }).selectOption('Assigned');
  await page.getByRole('button', { name: 'Save issue update' }).click();
  await expect(page.locator('.issue-detail .detail-head')).toContainText('Assigned');
  await page.getByLabel('Status', { exact: true }).selectOption('Resolved');
  await page.getByLabel('Resolution note').fill('Pothole filled in the prototype.');
  await page.getByRole('button', { name: 'Save issue update' }).click();
  await expect(page.locator('.issue-detail .detail-head')).toContainText('Resolved');

  await page.goto('/#track/' + first);
  await expect(page.locator('.detail-head')).toContainText('Resolved');
  await page.getByRole('button', { name: 'Confirm it appears resolved' }).click();
  await expect(page.getByText('You confirmed the last recorded resolution.')).toBeVisible();

  await page.getByRole('link', { name: 'Report an issue' }).click();
  await page.getByText('More demo options', { exact: true }).click();
  await page.getByRole('button', { name: 'Use recurrence sample (English)' }).click();
  await page.getByRole('button', { name: 'Review report' }).click();
  await confirm(page);
  await page.goto('/#pulse/' + issueId);
  await expect(page.locator('.issue-detail .detail-head')).toContainText('Recurrence Reported');
  await expect(page.getByText('Why this was flagged')).toBeVisible();
  await expect(page.getByRole('link', { name: 'View the triggering report' })).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
  await expect(page.locator('.linked-reports article')).toHaveCount(3);
  await expect(page.locator('.issue-detail .timeline')).toContainText('Pothole filled in the prototype.');
  await expect(page.locator('.metrics > div').last()).toContainText('1');
  await expect(page.getByRole('link', { name: second, exact: true })).toBeVisible();
});

test('mobile typed report prompts for the missing location and remains trackable', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  await page.getByLabel('Transcript or typed report').fill('There is garbage piling up.');
  await page.getByRole('button', { name: 'Review report' }).click();
  await expect(page.getByText('Where exactly is the issue?')).toBeVisible();
  await page.getByLabel('Location or landmark').fill('Cedar Ward Market');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  const report = await confirm(page);
  await page.goto('/#track/' + report);
  await expect(page.locator('.detail')).toContainText('Cedar Ward Market');
});

test('speech event handling preserves original recognition and supports spoken clarification (mock events)', async ({ page }) => {
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      start() {
        setTimeout(() => {
          this.onstart();
          this.onresult({ results: [{
            0: { transcript: this.lang === 'hi-IN' ? 'कमल नगर बस स्टॉप' : 'There is a pothole.' },
            isFinal: true
          }] });
        }, 20);
      }
      stop() { this.onend(); }
      abort() {}
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start microphone' }).click();
  await expect(page.getByLabel('Transcript or typed report')).toHaveValue('There is a pothole.');
  await page.getByRole('button', { name: 'Stop microphone' }).click();
  await page.getByLabel('Transcript or typed report').fill('There is a dangerous pothole.');
  await page.getByRole('button', { name: 'Review report' }).click();
  await page.getByRole('button', { name: 'Speak the location' }).click();
  await expect(page.getByLabel('Location or landmark')).toHaveValue('There is a pothole.');
  await page.getByRole('button', { name: 'Stop microphone' }).click();
  await page.getByLabel('Location or landmark').fill('Wisteria Ward Road');
  const id = await confirm(page);
  const response = await page.request.get('/api/reports/' + id);
  const { report } = await response.json();
  expect(report.transcript).toBe('There is a pothole.');
  expect(report.description).toBe('There is a dangerous pothole.');
  expect(report.source).toBe('voice');
});

test('speech service network errors provide retry guidance and leave text reporting available', async ({ page }) => {
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      start() {
        queueMicrotask(() => {
          this.onerror({ error: 'network' });
          this.onend();
        });
      }
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Start microphone' }).click();
  await expect(page.locator('#voice-status')).toContainText('open this address in Google Chrome');
  await expect(page.getByRole('button', { name: 'Start microphone' })).toBeEnabled();
  await page.getByLabel('Transcript or typed report').fill('There is garbage piling up.');
  await page.getByRole('button', { name: 'Review report' }).click();
  await expect(page.getByText('Where exactly is the issue?')).toBeVisible();
});
