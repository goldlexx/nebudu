// Run with Playwright CLI on a tab opened at the local production preview.
async (preview) => {
  const origin = new URL(preview.url()).origin;
  if (!['localhost', '127.0.0.1'].includes(new URL(origin).hostname)) {
    throw new Error('Open the local preview before running this check.');
  }
  const context = await preview.context().browser().newContext({
    locale: 'ru-RU', timezoneId: 'Europe/Moscow',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const assert = (condition, message) => {
    if (!condition) throw new Error(message);
  };
  const waitForHash = (hash, language = '') => page.waitForURL(`${origin}/${language}${hash}`);
  const switcher = () => page.locator('header .locale-switch');
  const tab = (name) => page.getByRole('tab', { name, exact: true });
  const clickSwitch = async (target) => {
    assert(await switcher().getAttribute('href') === target, `Incorrect switch URL for ${target}`);
    await switcher().focus();
    await page.keyboard.press('Enter');
    await page.waitForURL(origin + target);
  };

  try {
    await page.goto(origin + '/en/#faq');
    await page.getByRole('heading', { name: 'My Life. My Choice.' }).waitFor();
    await clickSwitch('/#faq');

    await page.goto(origin + '/#workspace');
    const form = page.locator('#personalStartForm');
    const previousDate = await page.evaluate(() => {
      const date = new Date();
      date.setDate(date.getDate() - 15);
      return new Intl.DateTimeFormat('sv-SE').format(date);
    });
    await form.locator('input[type=date]').fill(previousDate);
    await form.locator('input[type=time]').fill('08:00');
    await page.locator('#personalCigsInput').fill('12');
    await page.locator('#personalPackInput').fill('250');
    await page.locator('#startCounterBtn').click();
    await page.locator('#personalActiveCounter').waitFor();
    await tab('Дневник').click();
    await page.getByRole('button', { name: 'Было тяжело, но вы справились', exact: true }).click();
    await page.locator('#diaryNote').fill('Запись до переключения');
    await page.locator('#saveDiaryBtn').click();
    await page.locator('#diaryStatus').getByText('Запись сохранена на этом устройстве.').waitFor();
    await page.locator('#diaryNote').fill('Несохранённый черновик');

    const warning = page.waitForEvent('dialog').then(async (dialog) => {
      const message = dialog.message();
      await dialog.dismiss();
      return message;
    });
    await switcher().click();
    assert((await warning).includes('черновики'), 'Missing draft warning');
    await waitForHash('#workspace/diary');
    assert(await page.locator('#diaryNote').inputValue() === 'Несохранённый черновик', 'Draft lost after cancelling');

    page.once('dialog', (dialog) => dialog.accept());
    await clickSwitch('/en/#workspace/diary');
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#diaryNote')?.value === 'Запись до переключения');
    const mood = page.getByRole('button', { name: 'It was hard, but I got through it', exact: true });
    assert(await mood.getAttribute('aria-pressed') === 'true', 'Saved mood did not follow language switch');
    await tab('Milestones').click();
    assert(await switcher().getAttribute('href') === '/#workspace/achievements', 'Milestones anchor was dropped');
    await page.locator('#unlockedSummary').getByText('Reached: 4 of 8').waitFor();
    await tab('Settings').click();
    await page.locator('#toggleEditBaseBtn').click();
    assert(await page.locator('#editCigsInput').inputValue() === '12', 'Saved cigarette count was lost');
    assert(await page.locator('#editPackInput').inputValue() === '250', 'Saved price was lost');
    await clickSwitch('/#workspace/settings');

    await page.goto(origin + '/en/privacy/#analytics');
    await page.getByRole('heading', { name: 'Privacy policy', exact: true }).waitFor();
    await clickSwitch('/privacy/#analytics');
    assert(!errors.length, errors.join('\n'));
    return 'Language navigation, draft guard, shared saved data and policy anchors passed.';
  } finally {
    await context.close();
  }
}
