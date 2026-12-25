/**
 * 遊び方(docs/01 §9.7)。説明ではなく**実際に 1 手動く**ことが要件なので、
 * 文言ではなく「置いたら盤と手持ちが変わる」ことを見る。
 */
import { expect } from "@playwright/test";
import { dragPiece, expectEvent, firstRun, grabPiece, test } from "./helpers";

const filled = (page: import("@playwright/test").Page, sel: string) =>
  page.locator(`${sel} .cell:not([data-c="0"])`);

test("ホームから開き、1 手置くと盤とかけらが変わる", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("howto-link").click();
  await expect(page.getByTestId("howto-screen")).toBeVisible();

  await expect(filled(page, ".board")).toHaveCount(8); // START の 8 マス
  await expect(filled(page, '[data-testid="hand"]')).toHaveCount(1); // 最初は 1 マス

  // 本編と同じく、引っぱって置く。
  await dragPiece(page, 4, 0);

  // 置いた分だけ盤が増え、まわりの形が返ってくるので手持ちが 2 マスになる(熱 1 → 2)。
  await expect(filled(page, ".board")).toHaveCount(9);
  await expect(filled(page, '[data-testid="hand"]')).toHaveCount(2);
  await expect(page.getByTestId("howto-caption")).not.toHaveText("");
});

test("おまかせで 1 手 / はじめから(キーボードでも同じことができる)", async ({ page }) => {
  await page.goto("/#/howto");
  await expect(page.getByTestId("howto-screen")).toBeVisible();
  const before = await page.getByTestId("howto-caption").textContent();

  await page.getByTestId("howto-auto").click();
  await expect(page.getByTestId("howto-caption")).not.toHaveText(before ?? "");
  await expect(filled(page, ".board")).toHaveCount(9);

  await page.getByTestId("howto-reset").click();
  await expect(filled(page, ".board")).toHaveCount(8);
  await expect(page.getByTestId("howto-caption")).toHaveText(before ?? "");
});

test("いちばん最初にゲームへ入るときだけ、遊び方を挟む(押した先へ戻る)", async ({ page }) => {
  await firstRun(page);
  await page.goto("/");
  // 今日の挑戦を押しても遊び方へ寄り道し、「はじめる」でその行き先へ戻る。
  await page.getByTestId("daily-play").click();
  await expect(page.getByTestId("howto-screen")).toBeVisible();
  expect(page.url()).toContain("next=");

  await page.getByTestId("howto-start").click();
  await expect(page.getByTestId("board")).toBeVisible();
  await expect(page.getByTestId("modetag")).toContainText("challenge");

  // 2 回目からは挟まらない(firstRun の init script は読み込みのたびに印を消すので、
  // ここはリロードせずアプリ内の遷移で戻る)。
  await page.getByTestId("back").click();
  await expect(page.getByTestId("home-screen")).toBeVisible();
  await page.getByTestId("endless-play").click();
  await expect(page.getByTestId("board")).toBeVisible();
});

test("`#/play` を直接開いた人は素通しする(ゲーム画面の表示速度を測れるように)", async ({
  page,
}) => {
  await firstRun(page);
  await page.goto("/#/play");
  await expect(page.getByTestId("board")).toBeVisible();
  await expect(page.getByTestId("howto-screen")).toHaveCount(0);
});

test("共有リンクから初めて来た人には、先に遊び方を見せる(docs/01 §9.7)", async ({ page }) => {
  await firstRun(page);
  await page.goto("/?r=share#/daily");
  await expect(page.getByTestId("howto-screen")).toBeVisible();
  await page.getByTestId("howto-start").click();
  await expect(page.getByTestId("modetag")).toContainText("challenge");

  const start = await expectEvent(page, (e) => e["event"] === "session_start");
  expect(start["ref"]).toBe("share");
});

test("共有リンクでも、遊んだことのある人は今日の挑戦へ直行する", async ({ page }) => {
  await page.goto("/?r=share#/daily");
  await expect(page.getByTestId("board")).toBeVisible();
  await expect(page.getByTestId("howto-screen")).toHaveCount(0);
});

test("本編と同じ操作で動く: 狙うと予告が出て、タップだけなら引っぱり方を伝える", async ({
  page,
}) => {
  await page.goto("/#/howto");
  await expect(page.getByTestId("howto-start")).toBeVisible();

  // タップでは置かれない。無反応にもしない。
  await page.locator("#c-4-0").click();
  await expect(page.getByTestId("howto-caption")).toContainText("drag it onto the board");
  await expect(filled(page, ".board")).toHaveCount(8);

  const drop = await grabPiece(page, 4, 0);
  await expect(page.getByTestId("next-piece")).toBeVisible();
  await drop();
  await expect(filled(page, ".board")).toHaveCount(9);
});

test("矢印と Enter でも 1 手置け、「はじめる」は Enter で押せる", async ({ page }) => {
  await page.goto("/#/howto");
  await expect(page.getByTestId("howto-start")).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(filled(page, ".board")).toHaveCount(9);
  await page.getByTestId("howto-start").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("game-screen")).toBeVisible();
});

for (const [width, height] of [
  [393, 659],
  [360, 640],
  [812, 375],
  [667, 375],
  [734, 343], // iPhone 15 の横向き(ブラウザの枠を除いた広さ)
] as const) {
  test(`「はじめる」までが 1 画面に収まる(${width}×${height})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/#/howto");
    await expect(page.getByTestId("howto-start")).toBeVisible();
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await expect(page.getByTestId("howto-start")).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId("hand")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".board")).toBeInViewport({ ratio: 1 });
  });
}

for (const [what, file] of [
  ["画面", /\/screens\/howto\.ts/],
  ["文言", /\/howto\.en\.json/],
] as const) {
  test(`${what}を読み込めなくても白い画面で止まらず、押した先へ進む`, async ({ page }) => {
    await firstRun(page);
    await page.route(file, (route) => route.abort());
    await page.goto("/");
    await page.getByTestId("endless-play").click();
    await expect(page.getByTestId("board")).toBeVisible();
    await page.getByTestId("back").click();
    await expect(page.getByTestId("home-screen")).toBeVisible();
  });
}
