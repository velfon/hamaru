/**
 * 後読みの画面を取りに行けなかったときの画面(docs/02 §11 N-15)。
 * 版の入れ替え直後や電波が悪いとき。ページごと読み直せば、新しい版のファイルを取りに行く。
 */
import { t } from "../../i18n";
import { el } from "../dom";
import { navigate } from "../router";
import { button, iconButton, ICON_BACK } from "./button";

export function showLoadFailed(container: HTMLElement, back: string): void {
  container.replaceChildren(
    el("div", { class: "screen", "data-testid": "load-failed" }, [
      el("div", { class: "topbar" }, [
        iconButton({
          label: t("game.back"),
          paths: ICON_BACK,
          testId: "back",
          onClick: () => navigate(back),
        }),
      ]),
      button({
        label: t("ranking.retry"),
        variant: "secondary",
        testId: "load-retry",
        onClick: () => location.reload(),
      }),
    ]),
  );
}
