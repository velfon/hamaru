/**
 * 画面全体に重ねる結果画面(docs/01 §9.3、docs/09 §5)。
 *
 * 出ている間は後ろの画面を `inert` にする。`aria-modal` だけでは Tab が後ろのボタンへ抜け、
 * 見えない「戻る」や音のボタンを押せてしまう。
 */
export function openOverlay(node: HTMLElement): () => void {
  const app = document.querySelector<HTMLElement>("#app");
  if (app !== null) app.inert = true;
  document.body.appendChild(node);
  node.querySelector<HTMLButtonElement>("button")?.focus();
  return () => {
    node.remove();
    if (app !== null) app.inert = false;
  };
}
