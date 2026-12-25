/**
 * 置く前の予告(docs/01 §8.1)。予告と、実際に置いた結果が食い違わないことを見る。
 */
import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "../../src/config";
import { validPositions } from "../../src/core/board";
import { newGame, place } from "../../src/core/game";
import type { GameState } from "../../src/core/types";
import { previewPlacement } from "../../src/ui/preview";

const config = DEFAULT_CONFIG;

/** 下段が (9,9) を残して埋まった盤。 */
function almostRow(): GameState {
  const state = newGame(config, "endless", "preview", 0);
  const board = new Uint8Array(100);
  for (let x = 0; x < 9; x++) board[90 + x] = 2;
  board[0] = 4;
  return { ...state, board, heat: 6 };
}

describe("previewPlacement", () => {
  it("返ってくるかけら・消える列は、実際に置いた結果と一致する", () => {
    let state = newGame(config, "endless", "preview:walk", 0);
    for (let i = 0; i < 40 && state.status === "playing"; i++) {
      const spots = validPositions(state.board, state.size, state.piece);
      for (const [x, y] of spots) {
        const preview = previewPlacement(state, config, x, y);
        const after = place(state, config, x, y);
        expect(preview.valid).toBe(true);
        expect(preview.next).toEqual(after.state.piece);
        expect(preview.rows).toEqual(after.result.clearedRows);
        expect(preview.cols).toEqual(after.result.clearedCols);
      }
      const spot = spots[(i * 7) % spots.length];
      if (spot === undefined) break;
      state = place(state, config, spot[0], spot[1]).state;
    }
    expect(state.moves).toBeGreaterThan(10);
  });

  it("盤は変えない", () => {
    const state = almostRow();
    const before = [...state.board];
    previewPlacement(state, config, 9, 9);
    expect([...state.board]).toEqual(before);
  });

  it("消える手なら、返ってくるのは 1 マス(熱が下がる)", () => {
    const preview = previewPlacement(almostRow(), config, 9, 9);
    expect(preview.rows).toEqual([9]);
    expect(preview.next?.cells).toHaveLength(1);
  });

  it("置けない場所では何も出さない", () => {
    const preview = previewPlacement(almostRow(), config, 0, 9);
    expect(preview).toMatchObject({ valid: false, cells: [], rows: [], cols: [], next: null });
  });

  it("面がそこで終わる手(クリア・手数切れ)には、次のかけらが無い", () => {
    const base: GameState = { ...almostRow(), mode: "level" };
    const clear = { ...base, level: { no: 1, goal: 1, moveLimit: 9 } };
    expect(previewPlacement(clear, config, 9, 9)).toMatchObject({ valid: true, next: null });
    const last = { ...base, level: { no: 1, goal: 5, moveLimit: 1 } };
    expect(previewPlacement(last, config, 5, 5)).toMatchObject({ valid: true, next: null });
    const more = { ...base, level: { no: 1, goal: 5, moveLimit: 9 } };
    expect(previewPlacement(more, config, 5, 5).next).not.toBeNull();
  });
});
