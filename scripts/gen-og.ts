/**
 * 共有リンクのカード画像 `public/og.jpg`(1200×630。docs/03 §8)を書き出す。
 *
 * 絵は飾りではなく**ルールそのもの**: 盤に 1 マス置く → まわりの形が金継ぎの線を伝って手に返る。
 * 返ってくる形は `src/core` の `deriveNextPiece` で求めるので、絵がルールに嘘をつかない。
 *
 * JPEG にしているのは、PWA の precache(`vite.config.ts` の globPatterns)に入れないため。
 * 遊ぶ人の端末には要らない画像で、読みに来るのはリンクを展開するサービスだけ。
 *
 *   npx tsx scripts/gen-og.ts
 */
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { DEFAULT_CONFIG } from "../src/config";
import { createBoard } from "../src/core/board";
import { deriveNextPiece } from "../src/core/derive";
import ja from "../src/i18n/ja.json" with { type: "json" };

const root = new URL("../", import.meta.url);
const read = (path: string): Buffer => readFileSync(new URL(path, root));

const SIZE = DEFAULT_CONFIG.board.size;
const PITCH = 104;
const CELL = 96;
const BOARD = { left: 640, top: -56 };
const HAND = { left: 76, top: 408, pitch: 62, cell: 57 };

/* 盤: いま置いたのは PLACED。まわりの 3×3 にある L 字が返ってくる。 */
const PLACED: [number, number] = [2, 3];
const SOURCE: Array<[number, number, number]> = [
  [1, 2, 2],
  [1, 3, 3],
  [1, 4, 5],
  [2, 4, 4],
];
const OTHERS: Array<[number, number, number]> = [
  [4, 1, 6],
  [5, 1, 1],
  [4, 5, 3],
  [0, 6, 6],
];

const board = createBoard(SIZE);
for (const [x, y, c] of [...SOURCE, ...OTHERS]) board[y * SIZE + x] = c;
board[PLACED[1] * SIZE + PLACED[0]] = 1;

// 熱 6 → 4 マス。L 字がそのままの形で返る。
const piece = deriveNextPiece(board, SIZE, [PLACED], 6, DEFAULT_CONFIG.sakate, 7);
const expected = SOURCE.map(([x, y]) => `${x - 1},${y - 2}`).sort();
if (piece.cells.map(String).sort().join() !== expected.join()) {
  throw new Error("盤の L 字と返ってくる形が違います。SOURCE か熱を見直してください。");
}

const tile = (left: number, top: number, size: number, color: number): string =>
  `<i class="${color === 0 ? "e" : `t c${color}`}" style="left:${left}px;top:${top}px;width:${size}px;height:${size}px;border-radius:${size * 0.14}px"></i>`;

let tiles = "";
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    tiles += tile(x * PITCH, y * PITCH, CELL, board[y * SIZE + x] ?? 0);
  }
}
const hand = piece.cells
  .map(([x, y]) =>
    tile(HAND.left + x * HAND.pitch, HAND.top + y * HAND.pitch, HAND.cell, piece.color),
  )
  .join("");

/* 金の線: L 字の目地をなぞり、そのまま手元まで走る。 */
const g = (PITCH - CELL) / 2;
const bx = (x: number): number => BOARD.left + x * PITCH - g;
const by = (y: number): number => BOARD.top + y * PITCH - g;
const outline = [
  [bx(1), by(2)],
  [bx(2), by(2)],
  [bx(2), by(4)],
  [bx(3), by(4)],
  [bx(3), by(5)],
  [bx(1), by(5)],
]
  .map((p) => p.join(","))
  .join(" ");
/** 焼き物のひび: 細かく不規則に折れ、途中で小さく枝分かれする(まっすぐだと折れ線グラフに見える)。 */
const CRACK =
  "736,414 700,431 668,421 628,452 590,444 556,476 512,470 470,503 421,497 384,524 330,521 286,548 240,545 212,561";
const BRANCHES = ["628,452 634,482 622,500", "512,470 496,446", "384,524 392,551 380,566"];

const html = `<!doctype html><html lang="ja" data-theme="dark"><meta charset="utf-8"><style>
${read("src/styles/tokens.css").toString("utf8")}
@font-face{font-family:Unbounded;font-weight:700 900;src:url(data:font/woff2;base64,${read("public/fonts/unbounded-var.woff2").toString("base64")}) format("woff2")}
*{margin:0;box-sizing:border-box}
body{width:1200px;height:630px;overflow:hidden;position:relative;background:var(--kiln);color:var(--ink)}
.board{position:absolute;left:${BOARD.left}px;top:${BOARD.top}px}
.plate{position:absolute;inset:-14px auto auto -14px;width:${SIZE * PITCH + 20}px;height:${SIZE * PITCH + 20}px;border-radius:20px;background:color-mix(in oklab,var(--kiln),black 14%)}
i{position:absolute;display:block}
.e{background:var(--cell-empty);box-shadow:inset 0 3px 5px color-mix(in oklab,var(--cell-edge),transparent 35%)}
.t{background:linear-gradient(160deg,color-mix(in oklab,var(--g),white 18%),var(--g) 55%,color-mix(in oklab,var(--g),black 12%));box-shadow:inset 0 2px 0 rgb(255 255 255/35%),0 4px 0 var(--cell-edge)}
${[1, 2, 3, 4, 5, 6].map((n) => `.c${n}{--g:var(--glaze-${n})}`).join("")}
h1{position:absolute;left:70px;top:104px;font:900 78px/1 Unbounded;letter-spacing:.01em}
p{position:absolute;left:76px;top:218px;font:600 31px/1.6 "Hiragino Sans","Noto Sans JP",system-ui,sans-serif}
svg{position:absolute;inset:0}
polyline,polygon{fill:none;stroke:var(--kintsugi);stroke-linejoin:round;stroke-linecap:round}
</style><body>
<div class="board"><div class="plate"></div>${tiles}</div>${hand}
<svg width="1200" height="630"><polygon points="${outline}" stroke-width="7"/><polyline points="${CRACK}" stroke-width="6"/>${BRANCHES.map((p) => `<polyline points="${p}" stroke-width="3"/>`).join("")}</svg>
<h1>HAMARU</h1><p>${ja["app.tagline"].replace("、", "、<br>")}</p></body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  const jpg = await page.screenshot({
    path: new URL("public/og.jpg", root).pathname,
    type: "jpeg",
    quality: 88,
  });
  console.log(`og.jpg: ${jpg.length} bytes`);
} finally {
  await browser.close();
}
