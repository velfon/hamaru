/**
 * いちばん最初の 1 回だけ、ゲームの前に遊び方を挟む(docs/01 §9.7)。
 *
 * ルータでは挟まない。`#/play` を直接開いた人(ブックマーク・Lighthouse)まで流れてしまい、
 * ゲーム画面そのものの表示速度が測れなくなる(docs/06 §9 N-11)。
 * 使うのは、ホームのボタンと、共有リンクから来たとき(`main.ts`)の 2 か所だけ。
 */
import { t } from "../i18n";
import { hasSeenHowto } from "../storage/local";
import { toast, TOAST_MS } from "./components/toast";
import { statsStore } from "./store";

/** `path` へ行く人を、初めてなら遊び方へ。「はじめる」で `path` に戻る。 */
export function entryPath(path: string): string {
  const first = !hasSeenHowto() && statsStore.get().gamesPlayed === 0;
  return first ? `/howto?next=${encodeURIComponent(path)}` : path;
}

/** 遊び方の次の行き先。アプリ内のパスだけを受け取る(外部 URL へ飛ばさない)。 */
export function howtoNext(query: URLSearchParams, fallback: string): string {
  const raw = query.get("next") ?? fallback;
  return raw.startsWith("/") && !raw.startsWith("//") ? raw : fallback;
}

/**
 * 遊び方を読み込めなかったとき、白い画面で止めずに押した先へ進める。
 * 履歴は置き換える(「戻る」で白い画面に戻らないように)。見た印は付けないので、次の機会にまた挟まる。
 */
export function skipHowto(query: URLSearchParams): void {
  location.replace(`#${howtoNext(query, "/")}`);
}

/**
 * まだ 1 手も置いていない人が盤や手持ちをタップしたら、引っぱって置くことを伝える
 * (docs/01 §8.1)。1 手でも置いた人には出さない。表示中は重ねない。
 */
export function createDragHint(moves: () => number): () => void {
  let shownUntil = 0;
  return () => {
    const now = performance.now();
    if (moves() > 0 || now < shownUntil) return;
    shownUntil = now + TOAST_MS;
    toast(t("game.dragHint"));
  };
}
