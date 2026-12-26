/**
 * docs/06 §5 の E2E シナリオ: smoke / clear / gameover / resume / keyboard / reduced-motion。
 */
import { expect, type Page } from "@playwright/test";
import {
  almostDead,
  almostFullRow,
  dragPiece,
  expectEvent,
  gotoState,
  grabPiece,
  makeState,
  test,
  placeNext,
  waitForBoardLayout,
} from "./helpers";

test("smoke: ホーム → エンドレス → ピースを置くとスコアが増える", async ({ page }, info) => {
  await page.goto("/");
  await expect(page.getByTestId("home-screen")).toBeVisible();
  await expect(page.getByTestId("daily-card")).toBeVisible();
  await page.screenshot({ path: `test-results/screens/home-${info.project.name}.png` });

  await page.getByTestId("endless-play").click();
  await expect(page.getByTestId("board")).toBeVisible();
  await expect(page.getByTestId("score")).toHaveText("0");

  // 開始盤はシードでタイルが散らばるので、置ける場所は実行時に決める(docs/01 §4.2)。
  await placeNext(page);
  await expect(page.getByTestId("score")).not.toHaveText("0");
  await page.screenshot({ path: `test-results/screens/game-${info.project.name}.png` });

  // 盤にタイルが増えている(形状によってはバウンディングボックスの原点は空セル。docs/01 §14 N-1)。
  expect(await page.locator('.board .cell:not([data-c="0"])').count()).toBeGreaterThan(0);
});

test("clear: 1 列そろうと消えて空セルに戻る", async ({ page }) => {
  await gotoState(
    page,
    makeState({ board: almostFullRow(), piece: { cells: [[0, 0]], color: 2 }, score: 100 }),
    "/play",
  );

  await dragPiece(page, 9, 9);

  // 状態遷移は演出に依存しない: 置いた直後に消えている。
  await expect(page.locator("#c-0-9")).toHaveAttribute("data-c", "0");
  await expect(page.locator("#c-9-9")).toHaveAttribute("data-c", "0");
  // 100 + 1(セル)+ 10(1 列)= 111。(0,0) のタイルは残るので全消しにはならない。
  await expect(page.getByTestId("score")).toHaveText("111");
  await expect(page.locator("#c-0-0")).not.toHaveAttribute("data-c", "0");
  await expect(page.getByTestId("live")).toContainText("1");
});

test("全消し: 盤が空になると +300 とラベルが出る(docs/01 §6)", async ({ page }) => {
  await gotoState(
    page,
    makeState({
      board: almostFullRow(10, false),
      piece: { cells: [[0, 0]], color: 2 },
      score: 100,
    }),
    "/play",
  );

  await dragPiece(page, 9, 9);
  // 100 + 1 + 10 + 300
  await expect(page.getByTestId("score")).toHaveText("411");
  await expect(page.getByTestId("boardclear")).toBeVisible();
});

test("gameover: 詰みの盤で置くとオーバーレイ → もう一度で新しいゲーム", async ({ page }) => {
  await gotoState(
    page,
    makeState({
      board: almostDead(),
      piece: { cells: [[0, 0]], color: 2 },
      heat: 2, // 次のかけらは 2 マス → 飛び飛びの空きには置けない
      score: 4200,
      linesCleared: 18,
      longestStreak: 5,
      moves: 52,
    }),
    "/play",
  );

  await dragPiece(page, 5, 5);

  const overlay = page.getByTestId("gameover");
  await expect(overlay).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("final-score")).toHaveText("4,201");
  await expect(overlay.getByTestId("retry")).toBeVisible();

  await expectEvent(page, (e) => e["event"] === "game_end" && e["reason"] === "over");

  await overlay.getByTestId("retry").click();
  await expect(overlay).toBeHidden();
  await expect(page.getByTestId("score")).toHaveText("0");
});

test("resume: 数手置いてリロード → 続きから で盤が復元する", async ({ page }) => {
  await page.goto("/#/play");
  await placeNext(page); // 始めの盤にはタイルが散っているので、置ける場所に置く
  await expect(page.getByTestId("score")).not.toHaveText("0");
  const score = await page.getByTestId("score").textContent();

  await page.goto("/");
  await page.reload();

  await expect(page.getByTestId("endless-restart")).toBeVisible();
  await page.getByTestId("endless-play").click();
  await expect(page.getByTestId("score")).toHaveText(score ?? "");
  expect(await page.locator('.board .cell:not([data-c="0"])').count()).toBeGreaterThan(0);
});

test("keyboard: キーボードだけで 1 ピース置ける(docs/01 §8.2)", async ({ page }) => {
  await gotoState(page, makeState({ piece: { cells: [[0, 0]], color: 2 } }), "/play");

  // 逆手は手持ちが 1 個なので「選ぶ」操作が無い。矢印でカーソルが出る(docs/01 §8.2)
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#c-0-0")).toHaveAttribute("data-cursor", "1");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#c-1-2")).toHaveAttribute("data-cursor", "1");
  await page.keyboard.press("Enter");

  await expect(page.locator("#c-1-2")).not.toHaveAttribute("data-c", "0");
  await expect(page.getByTestId("score")).toHaveText("1");
  await expect(page.getByTestId("live")).toContainText("1");
});

test("keyboard: Esc でカーソルを消すとゴーストが消える", async ({ page }) => {
  await gotoState(page, makeState({ piece: { cells: [[0, 0]], color: 2 } }), "/play");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("[data-ghost]").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-ghost]")).toHaveCount(0);
});

test.describe("reduced-motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("軽減設定では配置・消去が即時に反映される", async ({ page }) => {
    await gotoState(
      page,
      makeState({ board: almostFullRow(), piece: { cells: [[0, 0]], color: 2 } }),
      "/play",
    );
    await dragPiece(page, 9, 9);

    // 待たずに(= 演出の完了を待たずに)最終状態になっている。
    expect(await page.locator("#c-5-9").getAttribute("data-c")).toBe("0");
    expect(await page.getByTestId("score").textContent()).toBe("11");
  });
});

test("盤外にドロップするとキャンセルされる(docs/01 §8.1)", async ({ page }) => {
  await gotoState(page, makeState({ piece: { cells: [[0, 0]], color: 2 } }), "/play");
  await waitForBoardLayout(page);
  const slot = await page.getByTestId("hand").boundingBox();
  if (slot === null) throw new Error("slot が見つかりません");

  await page.mouse.move(slot.x + slot.width / 2, slot.y + slot.height / 2);
  await page.mouse.down();
  await page.locator(".dragpiece").waitFor({ state: "attached" });
  await page.mouse.move(5, 5, { steps: 6 });
  await expect(page.locator("[data-ghost]")).toHaveCount(0);
  await page.mouse.up();

  await expect(page.getByTestId("score")).toHaveText("0");
  await expect(page.getByTestId("hand")).toBeEnabled();
});

test("消去プレビュー: 置くと消える行が下塗りされる(docs/01 §8.1)", async ({ page }) => {
  await gotoState(
    page,
    makeState({ board: almostFullRow(), piece: { cells: [[0, 0]], color: 2 } }),
    "/play",
  );
  const drop = await grabPiece(page, 9, 9);
  await expect(page.locator('[data-preview="1"]')).toHaveCount(10);
  await drop();
  await expect(page.locator('[data-preview="1"]')).toHaveCount(0);
});

/** 手持ち / 予告のかけらの形(「幅:色の並び」)。 */
const shapeOf = (page: Page, selector: string): Promise<string> =>
  page.locator(selector).evaluate((grid) => {
    const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    const cells = [...grid.querySelectorAll<HTMLElement>(".cell")].map((c) => c.dataset["c"]);
    return `${columns}:${cells.join("")}`;
  });

test("予告: 狙った場所から返ってくるかけらが、置く前に見える(docs/01 §8.1)", async ({ page }) => {
  // (4,4) のまわりに縦 3 マス。熱 3 → 置くと 4 になり、3 マスがそのまま返る。
  const board = new Uint8Array(100);
  for (const y of [3, 4, 5]) board[y * 10 + 3] = 2;
  await gotoState(page, makeState({ board, heat: 3 }), "/play");
  const next = page.getByTestId("next-piece");
  await expect(next).toHaveCount(0);

  const drop = await grabPiece(page, 4, 4);
  await expect(next).toBeVisible();
  await expect(page.locator(".heat__pip")).toHaveCount(3);
  // 運んでいるかけらは、盤のマスと同じ大きさで見えている(以前は 0×0 で見えなかった)。
  const carried = await page
    .locator(".dragpiece .cell")
    .first()
    .evaluate((c) => (c as HTMLElement).offsetWidth);
  const onBoard = await page.locator("#c-0-0").evaluate((c) => (c as HTMLElement).offsetWidth);
  expect(carried).toBeGreaterThan(8);
  expect(Math.abs(carried - onBoard)).toBeLessThanOrEqual(1);
  const promised = await shapeOf(page, '[data-testid="next-piece"] .slot__grid');
  expect(promised).toMatch(/^1:(\d)\1\1$/);

  await drop();
  await expect(next).toHaveCount(0);
  expect(await shapeOf(page, '[data-testid="hand"] > .slot__grid')).toBe(promised);
});

test("予告: 消える手なら 1 マスに戻ると分かる。盤の外では出ない", async ({ page }) => {
  await gotoState(page, makeState({ board: almostFullRow(), heat: 7 }), "/play");
  await waitForBoardLayout(page);
  await expect(page.locator(".heat__pip")).toHaveCount(5);

  await grabPiece(page, 9, 9);
  await expect(page.locator('[data-testid="next-piece"] .cell')).toHaveCount(1);
  await expect(page.locator(".heat__pip")).toHaveCount(1);

  await page.mouse.move(5, 5, { steps: 6 });
  await expect(page.getByTestId("next-piece")).toHaveCount(0);
  await expect(page.locator(".heat__pip")).toHaveCount(5);
  await page.mouse.up();
});

test("予告: キーボードのカーソルでも出て、Esc で消える", async ({ page }) => {
  await gotoState(page, makeState(), "/play");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("next-piece")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("next-piece")).toHaveCount(0);
});

test("効果音: 置いた時と消えた時に音が出る(docs/10 §6)", async ({ page }) => {
  // 音そのものは聞けないので、Web Audio のノードが作られた数を数える。
  // BGM は OFF にしておく(鳴っていると数が増え続けて効果音と区別できない)。
  await page.addInitScript(() => {
    localStorage.setItem(
      "hamaru:v1:settings",
      JSON.stringify({
        schemaVersion: 1,
        data: {
          lang: "auto",
          theme: "auto",
          haptics: true,
          motion: "system",
          previewClears: true,
          music: false,
          sfx: true,
          leaderboard: false,
        },
      }),
    );
    const w = window as unknown as { __nodes?: number; __ctx?: AudioContext };
    w.__nodes = 0;
    const proto = AudioContext.prototype;
    const osc = proto.createOscillator;
    const buf = proto.createBufferSource;
    proto.createOscillator = function (this: AudioContext) {
      w.__nodes = (w.__nodes ?? 0) + 1;
      w.__ctx = this;
      return osc.call(this);
    };
    proto.createBufferSource = function (this: AudioContext) {
      w.__nodes = (w.__nodes ?? 0) + 1;
      w.__ctx = this;
      return buf.call(this);
    };
  });

  const nodes = (): Promise<number> =>
    page.evaluate(() => (window as unknown as { __nodes?: number }).__nodes ?? 0);
  const reset = (): Promise<void> =>
    page.evaluate(() => {
      (window as unknown as { __nodes: number }).__nodes = 0;
    });

  // (9,9) に 1 マス置くと「行 + 列」の 2 本が消える盤。(0,0) の 1 マスで全消しにはしない。
  const board = almostFullRow();
  for (let y = 0; y < 9; y++) board[y * 10 + 9] = 2;
  await gotoState(page, makeState({ board, piece: { cells: [[0, 0]], color: 2 } }), "/play");
  await waitForBoardLayout(page);
  await expect(page.getByTestId("sound")).toHaveAttribute("aria-pressed", "true");

  // 2 本消える手 → 消える音(分散和音)
  await reset();
  await dragPiece(page, 9, 9);
  await expect(page.getByTestId("score")).not.toHaveText("0");
  await expect.poll(nodes, { timeout: 15_000 }).toBeGreaterThan(0);
  const cleared = await nodes();

  // 消えない手 → 置く音(短い単発)。消える音より音数が少ない
  await reset();
  await placeNext(page);
  await expect.poll(nodes, { timeout: 15_000 }).toBeGreaterThan(0);
  expect(await nodes()).toBeLessThan(cleared);
});

test("横向き: 盤の右に手持ちが並び、どちらも画面に収まる(docs/03 §4)", async ({ page }) => {
  await page.setViewportSize({ width: 812, height: 375 });
  // 縦に 5 マス = いちばん背の高いかけら。熱 9 → 「次」も 5 マス。
  const piece = { cells: [0, 1, 2, 3, 4].map((y) => [0, y] as const), color: 2 as const };
  await gotoState(page, makeState({ piece, heat: 9 }), "/play");
  await waitForBoardLayout(page);
  const board = await page.getByTestId("board").boundingBox();
  if (board === null) throw new Error("盤が見つかりません");
  for (const id of ["hand", "heat"]) {
    const box = await page.getByTestId(id).boundingBox();
    if (box === null) throw new Error(`${id} が見つかりません`);
    expect(box.x, id).toBeGreaterThanOrEqual(board.x + board.width);
    expect(box.x + box.width, id).toBeLessThanOrEqual(812);
    expect(box.y, id).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height, id).toBeLessThanOrEqual(375);
  }
});

test("タップだけでは置かれず、最初の 1 手までは引っぱり方を案内する(docs/01 §8.1)", async ({
  page,
}) => {
  await gotoState(page, makeState(), "/play");
  await waitForBoardLayout(page);
  const filledCells = page.locator('.board .cell:not([data-c="0"])');

  await page.locator("#c-5-5").click();
  await expect(page.getByTestId("toast")).toHaveCount(1);
  await page.locator("#c-5-5").click();
  await expect(page.getByTestId("toast")).toHaveCount(1); // 重ねない
  await expect(page.getByTestId("toast")).toHaveCount(0);
  await expect(filledCells).toHaveCount(0);

  // 1 手置いた人には、もう出さない。
  await dragPiece(page, 0, 0);
  await expect(filledCells).toHaveCount(1);
  await page.locator("#c-5-5").click();
  await expect(page.getByTestId("toast")).toHaveCount(0);
});

test("タッチで手持ちに触れただけでは、持ち上がった先の盤に置かれない", async ({ page }) => {
  await gotoState(page, makeState(), "/play");
  await waitForBoardLayout(page);
  // 指より 70px 上に持ち上がるので、手持ちの上端に触れると盤の下段が狙いになる。
  const ghosts = await page.evaluate(() => {
    const slot = document.querySelector<HTMLElement>('[data-testid="hand"]');
    if (slot === null) throw new Error("手持ちが見つかりません");
    const r = slot.getBoundingClientRect();
    const o = {
      bubbles: true,
      cancelable: true,
      pointerId: 7,
      pointerType: "touch",
      clientX: r.left + r.width / 2,
      clientY: r.top + 4,
    };
    slot.dispatchEvent(new PointerEvent("pointerdown", o));
    const n = document.querySelectorAll("[data-ghost]").length;
    document.dispatchEvent(new PointerEvent("pointerup", o));
    return n;
  });
  expect(ghosts).toBe(1);
  await expect(page.locator(".dragpiece")).toHaveCount(0);
  await expect(page.locator('.board .cell:not([data-c="0"])')).toHaveCount(0);
});

test("keyboard: ほかのボタンにフォーカスがあるとき、Enter はそのボタンを押す", async ({ page }) => {
  await gotoState(page, makeState(), "/play");
  await page.keyboard.press("ArrowDown");
  await page.getByTestId("back").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("home-screen")).toBeVisible();
});

for (const [mode, w, h] of [
  ["daily", 734, 343],
  ["endless", 734, 343],
  ["daily", 360, 640],
] as const) {
  test(`ゲームオーバーのボタンがすべて画面に収まる(${mode} ${w}×${h})`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const state = makeState({ mode, board: almostDead(), heat: 5 });
    await gotoState(page, state, mode === "daily" ? "/daily" : "/play");
    await dragPiece(page, 0, 0);
    const overlay = page.getByTestId("gameover");
    await expect(overlay).toBeVisible({ timeout: 10_000 });
    if (mode === "daily") await expect(page.getByTestId("daily-best")).toBeVisible();
    for (const button of await overlay.locator("button").all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
    }
    await expect(page.getByTestId("over-reason")).toBeInViewport({ ratio: 1 });
  });
}

test("ゲームオーバー: ごく小さい画面でも、スクロールして最後のボタンまで届く", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 420 });
  await gotoState(page, makeState({ mode: "daily", board: almostDead(), heat: 5 }), "/daily");
  await dragPiece(page, 0, 0);
  await expect(page.getByTestId("daily-best")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("over-reason")).toBeVisible();
  await page.getByTestId("over-home").click();
  await expect(page.getByTestId("home-screen")).toBeVisible();
});

test("ゲームオーバー: 自己ベストに届かなければ、あと何点かを出す(docs/01 §9.3)", async ({
  page,
}) => {
  await gotoState(page, makeState({ board: almostDead(), heat: 5, score: 100 }), "/play");
  await dragPiece(page, 0, 0);
  await expect(page.getByTestId("final-score")).toHaveText("101", { timeout: 10_000 });
  await expect(page.getByTestId("over-best")).toHaveCount(0); // 更新した回

  await gotoState(page, makeState({ board: almostDead(), heat: 5, score: 60 }), "/play");
  await dragPiece(page, 0, 0);
  await expect(page.getByTestId("over-best")).toHaveText("40 short of your best, 101", {
    timeout: 10_000,
  });
});

test("スコアが 5 桁でも、ベストの数字とモード名・ストリークが重ならない", async ({ page }) => {
  for (const [width, height] of [
    [393, 727],
    [320, 568],
    [734, 343],
  ] as const) {
    await page.setViewportSize({ width, height });
    await gotoState(page, makeState({ mode: "daily", score: 12_345, streak: 3 }), "/daily");
    await expect(page.getByTestId("streak")).toBeVisible();
    await expect(page.getByTestId("best")).toHaveText("12,345");
    const layout = await page.evaluate(() => {
      const box = (id: string): DOMRect =>
        document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect() ?? new DOMRect();
      const best = box("best");
      return {
        right: best.right,
        top: Math.min(box("modetag").top, box("streak").top),
        hits: ["modetag", "streak"].filter((id) => {
          const b = box(id);
          return b.left < best.right && best.left < b.right && b.bottom > best.top;
        }),
      };
    });
    expect(layout.hits, `${width}x${height}`).toEqual([]);
    expect(layout.right, `${width}x${height}`).toBeLessThanOrEqual(width);
    expect(layout.top, `${width}x${height}`).toBeGreaterThanOrEqual(0);
  }
});
