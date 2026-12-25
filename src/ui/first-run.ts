/**
 * いちばん最初の 1 回だけ、ゲームの前に遊び方を挟む(docs/01 §9.7)。
 *
 * ルータでは挟まない。`#/play` を直接開いた人(ブックマーク・Lighthouse)まで流れてしまい、
 * ゲーム画面そのものの表示速度が測れなくなる(docs/06 §9 N-11)。
 * 使うのは、ホームのボタンと、共有リンクから来たとき(`main.ts`)の 2 か所だけ。
 */
import { hasSeenHowto } from "../storage/local";
import { statsStore } from "./store";

/** `path` へ行く人を、初めてなら遊び方へ。「はじめる」で `path` に戻る。 */
export function entryPath(path: string): string {
  const first = !hasSeenHowto() && statsStore.get().gamesPlayed === 0;
  return first ? `/howto?next=${encodeURIComponent(path)}` : path;
}
