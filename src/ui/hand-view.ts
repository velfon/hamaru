/**
 * 手持ち(docs/01 §9.2、docs/03 §4)。逆手の手持ちは**常に 1 個**。
 *
 * かけらの下に「熱」を出す。熱は最後に消してからの手数で、これが上がると
 * 次のかけらが大きくなる。プレイヤーが**今まさに何を作っているか**を見せる器。
 *
 * 置き場所を狙っている間は、かけらが出ていって空いたこの場所に
 * 「そこへ置いたら返ってくるかけら」を薄く出す(docs/01 §8.1)。
 */
import type { Piece } from "../core/types";
import { t } from "../i18n";
import { el } from "./dom";

export interface HandView {
  root: HTMLElement;
  /** 手持ちのかけらと、次の大きさ(熱から決まる)を描く。 */
  render(piece: Piece, nextSize: number): void;
  /** 狙っている場所に置いたら返ってくるかけら。狙っていなければ null。 */
  setNext(piece: Piece | null): void;
  slotEl(): HTMLButtonElement;
  setDragging(on: boolean): void;
  setSelected(on: boolean): void;
  /** ゲームオーバー確定時に暗転させる(docs/03 §5)。 */
  markDead(): void;
  refreshLabels(): void;
}

function pieceBounds(piece: Piece): { w: number; h: number } {
  let w = 0;
  let h = 0;
  for (const [x, y] of piece.cells) {
    if (x + 1 > w) w = x + 1;
    if (y + 1 > h) h = y + 1;
  }
  return { w, h };
}

export function createHandView(): HandView {
  const slot = el("button", { type: "button", class: "slot", "data-testid": "hand" });
  const gauge = el("div", { class: "heat", "data-testid": "heat" });
  const root = el("div", { class: "hand" }, [slot, gauge]);
  let current: Piece = { cells: [[0, 0]], color: 1 };
  let currentNext = 1;
  let aimed: HTMLElement | null = null;
  let aimedKey = "";

  const label = (piece: Piece): string => {
    const { w, h } = pieceBounds(piece);
    return t("a11y.piece", { w, h, cells: piece.cells.length });
  };

  function buildGrid(piece: Piece): HTMLElement {
    const { w, h } = pieceBounds(piece);
    const grid = el("div", { class: "slot__grid" });
    grid.style.gridTemplateColumns = `repeat(${w}, calc(var(--unit) * 0.7))`;
    grid.style.gridTemplateRows = `repeat(${h}, calc(var(--unit) * 0.7))`;
    const filled = new Set(piece.cells.map(([dx, dy]) => `${dx},${dy}`));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        grid.appendChild(
          el("div", {
            class: "cell",
            "data-c": filled.has(`${x},${y}`) ? String(piece.color) : "0",
          }),
        );
      }
    }
    return grid;
  }

  /** 次のかけらの大きさ(= 熱)。消すと 1 に戻る。 */
  function paintGauge(nextSize: number): void {
    gauge.replaceChildren(
      el("span", { class: "heat__label" }, [t("game.next")]),
      ...Array.from({ length: Math.max(1, nextSize) }, () => el("span", { class: "heat__pip" })),
    );
    gauge.setAttribute("aria-label", t("a11y.next", { n: nextSize }));
  }

  function clearNext(): void {
    aimed?.remove();
    aimed = null;
    aimedKey = "";
    delete slot.dataset["next"];
  }

  function paint(piece: Piece, nextSize: number): void {
    clearNext();
    slot.removeAttribute("data-dead");
    slot.setAttribute("aria-label", label(piece));
    slot.replaceChildren(buildGrid(piece));
    paintGauge(nextSize);
  }

  return {
    root,
    render(piece, nextSize) {
      current = piece;
      currentNext = nextSize;
      paint(piece, nextSize);
    },
    setNext(piece) {
      // ポインタが動くたびに呼ばれるので、同じ形なら何もしない。
      const key = piece === null ? "" : `${piece.color}:${piece.cells.join(" ")}`;
      if (key === aimedKey) return;
      clearNext();
      if (piece === null) {
        paintGauge(currentNext);
        return;
      }
      aimedKey = key;
      aimed = el(
        "span",
        { class: "slot__next", "aria-hidden": "true", "data-testid": "next-piece" },
        [buildGrid(piece)],
      );
      slot.dataset["next"] = "1";
      slot.appendChild(aimed);
      // 消える手なら 1 に戻る。形と点の数がずれないように、点も置いた後の数にする。
      paintGauge(piece.cells.length);
    },
    slotEl: () => slot,
    setDragging(on) {
      if (on) slot.dataset["dragging"] = "1";
      else delete slot.dataset["dragging"];
    },
    setSelected(on) {
      if (on) slot.dataset["selected"] = "1";
      else delete slot.dataset["selected"];
    },
    markDead() {
      slot.dataset["dead"] = "1";
    },
    refreshLabels() {
      paint(current, currentNext);
    },
  };
}
