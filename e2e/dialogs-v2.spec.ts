/**
 * V2 마무리: 옛 금테 모양으로 남아 있던 창 5개가 V2 공용 팝업(rtd-popup-v2)으로 보이는지.
 *  업데이트(가짜 자바 다리) · 전투 기록(로비 메뉴) · 새 게임 확인(이어 할 판이 있을 때) · 등급 설명·피드백(전투 일시정지)
 *  412×915·320×640: 나무 테두리 + 크림 종이 본문, 창이 화면 안, 가로 넘침 없음, 버튼 44px 이상, 본문 글자 진한 잉크
 * 업데이트 표시: [나중에] 뒤 로비 메뉴 단추 빨간 점 + 메뉴 맨 위 [새 버전 v… 받기] → 창 다시 열기 (다리 없는 브라우저는 표시 없음).
 * 스크린샷 (deviceScaleFactor 1, SAVE_SCREENS=1일 때만): docs/screens/V2-dialog-{update,records,new-game,grade-guide,feedback}.png (412)
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { clickStart, openLobbyMenu } from './title';

const WOOD = 'rgb(122, 78, 54)';
const PAPER = 'rgb(243, 235, 211)';
const INK = 'rgb(59, 35, 20)';

const SIZES = [
  { width: 412, height: 915 },
  { width: 320, height: 640 },
] as const;

const OFFER = { type: 'available', version: '0.1.24', current: '0.1.23', size: 14717353, notes: '### 바뀐 점\n- 남은 창을 V2 모양으로' };

async function expectV2Popup(page: Page, dlg: Locator, name: string): Promise<void> {
  await expect(dlg).toBeVisible();
  await expect(dlg).toHaveClass(/rtd-popup-v2/);
  const vp = page.viewportSize()!;
  const r = await dlg.evaluate((d) => {
    const cs = getComputedStyle(d);
    const body = d.querySelector(':scope > .rtd-popup-body') as HTMLElement | null;
    const head = d.querySelector(':scope > .rtd-popup-head h2') as HTMLElement | null;
    const box = d.getBoundingClientRect();
    const buttons = [...d.querySelectorAll<HTMLElement>('button')].filter((b) => b.offsetParent !== null).map((b) => ({ id: b.dataset.testid ?? b.textContent, h: b.getBoundingClientRect().height }));
    return {
      bg: cs.backgroundColor,
      bodyBg: body ? getComputedStyle(body).backgroundColor : '',
      bodyInk: body ? getComputedStyle(body).color : '',
      titleColor: head ? getComputedStyle(head).color : '',
      box: { x: box.x, y: box.y, w: box.width, h: box.height },
      overflowX: d.scrollWidth > d.clientWidth + 1,
      buttons,
    };
  });
  expect(r.bg, `${name} 나무 테두리`).toBe(WOOD);
  expect(r.bodyBg, `${name} 종이 본문`).toBe(PAPER);
  expect(r.bodyInk, `${name} 본문 글자`).toBe(INK);
  expect(r.titleColor, `${name} 흰 제목`).toBe('rgb(255, 255, 255)');
  expect(r.box.x).toBeGreaterThanOrEqual(0);
  expect(r.box.y).toBeGreaterThanOrEqual(0);
  expect(r.box.x + r.box.w).toBeLessThanOrEqual(vp.width);
  expect(r.box.y + r.box.h).toBeLessThanOrEqual(vp.height);
  expect(r.overflowX, `${name} 가로 넘침`).toBe(false);
  for (const b of r.buttons) expect(b.h, `${name} 버튼 ${b.id}`).toBeGreaterThanOrEqual(44);
}

async function shot(page: Page, name: string): Promise<void> {
  if (!process.env.SAVE_SCREENS || page.viewportSize()!.width !== 412) return;
  await page.screenshot({ path: `docs/screens/V2-dialog-${name}.png`, animations: 'disabled' });
}

async function startAndPause(page: Page): Promise<void> {
  await clickStart(page);
  await expect(page.locator('[data-screen="game"]')).toBeVisible();
  await page.getByRole('button', { name: '일시정지' }).click();
  await expect(page.locator('[data-screen="pause"]')).toBeVisible();
}

for (const size of SIZES) {
  test.describe(`V2 창 (${size.width}×${size.height})`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize(size);
    });

    test('업데이트 창', async ({ page }) => {
      await page.addInitScript((answer) => {
        const w = window as unknown as { RandomTDNative: unknown; __rtdUpdate?: (p: unknown) => void };
        w.RandomTDNative = {
          checkUpdate: () => setTimeout(() => w.__rtdUpdate?.(answer), 150),
          startUpdate: () => undefined,
          openInstallSettings: () => undefined,
          cancelUpdate: () => undefined,
        };
      }, OFFER);
      await page.goto('/');
      const dlg = page.getByTestId('update-dialog');
      await expectV2Popup(page, dlg, '업데이트');
      await expect(page.getByTestId('update-title')).toHaveText('새 버전 v0.1.24이 나왔어요 (지금 v0.1.23)');
      await shot(page, 'update');
      await page.getByTestId('update-later').click();
      await expect(dlg).toBeHidden();
      // 업데이트 표시: [나중에] 뒤 메뉴 단추에 빨간 점 → 메뉴 맨 위 '새 버전 v… 받기' → 창이 다시 열린다
      const menu = page.locator('[data-action="lobby-menu"]');
      await expect(menu.locator('.rtd-notification')).toBeVisible();
      await expect(menu).toHaveAttribute('aria-label', '메뉴 · 새 버전 v0.1.24');
      await openLobbyMenu(page);
      await page.locator('[data-action="app-update"]').click();
      await expect(dlg).toBeVisible();
      await expect(page.getByTestId('update-title')).toHaveText('새 버전 v0.1.24이 나왔어요 (지금 v0.1.23)');
    });

    test('업데이트 다리가 없으면(브라우저) 메뉴에 새 버전 표시가 없다', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('[data-action="lobby-menu"] .rtd-notification')).toBeHidden();
      await openLobbyMenu(page);
      await expect(page.locator('[data-action="app-update"]')).toHaveCount(0);
    });

    test('전투 기록 창', async ({ page }) => {
      await page.goto('/');
      await openLobbyMenu(page);
      await page.getByRole('button', { name: '기록', exact: true }).click();
      await expectV2Popup(page, page.getByTestId('records-dialog'), '전투 기록');
      await shot(page, 'records');
      await page.getByTestId('records-close').click();
      await expect(page.getByTestId('records-dialog')).toBeHidden();
    });

    test('새 게임 확인 창', async ({ page }) => {
      await page.goto('/?seed=96');
      await clickStart(page);
      await expect(page.locator('[data-screen="game"]')).toBeVisible();
      await page.getByTestId('hud-ready').click();
      await page.evaluate(() => window.dispatchEvent(new Event('randomtd:native-pause')));
      await expect(page.locator('[data-screen="pause"]')).toBeVisible();
      await page.reload();
      await expect(page.locator('[data-action="resume-match"]')).toBeVisible();
      await page.locator('[data-action="new-game"]').click();
      await expectV2Popup(page, page.getByTestId('new-game-dialog'), '새 게임 확인');
      await shot(page, 'new-game');
      await page.getByTestId('new-game-cancel').click();
      await expect(page.getByTestId('new-game-dialog')).toBeHidden();
    });

    test('등급 설명·피드백 창 (전투 일시정지)', async ({ page }) => {
      await page.goto('/?seed=2424');
      await startAndPause(page);
      const pause = page.locator('[data-screen="pause"]');
      await pause.getByTestId('grade-guide-open').click();
      await expectV2Popup(page, page.getByTestId('grade-guide-dialog'), '등급 설명');
      await shot(page, 'grade-guide');
      await page.getByTestId('grade-guide-close').click();
      await expect(page.getByTestId('grade-guide-dialog')).toBeHidden();
      await pause.getByTestId('feedback-open').click();
      await expectV2Popup(page, page.getByTestId('feedback-dialog'), '피드백');
      await shot(page, 'feedback');
      await page.getByTestId('feedback-close').click();
      await expect(page.getByTestId('feedback-dialog')).toBeHidden();
    });
  });
}
