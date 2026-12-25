/**
 * 「ここに置いたらどうなるか」(docs/01 §8.1)。エンドレス / デイリー / レベルで共通。
 *
 * 本物の `place` を空撃ちして読む(純粋関数なので盤は変わらない)。別に計算し直さないから、
 * ルールを変えても**予告と結果が食い違わない**。
 */
import { place } from "../core/game";
import type { GameState, ResolvedConfig } from "../core/types";
import type { PlacementPreview } from "./drag";

export function previewPlacement(
  state: GameState,
  config: ResolvedConfig,
  x: number,
  y: number,
): PlacementPreview {
  const { result } = place(state, config, x, y);
  // レベルのクリア・手数切れでは、次のかけらを手にすることなく終わる。
  const ends = result.levelCleared === true || result.outOfMoves === true;
  return {
    valid: result.ok,
    cells: result.placedCells.map(([cx, cy]): [number, number] => [cx, cy]),
    color: state.piece.color,
    rows: [...result.clearedRows],
    cols: [...result.clearedCols],
    next: result.ok && !ends ? result.nextPiece : null,
  };
}
