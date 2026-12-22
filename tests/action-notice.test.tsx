// BH-60: the success message outlives the card that is removed from the list.
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { NoticeContext, useNoticeAction } from "@/components/admin/ActionNotice";

type State = { error?: string; success?: string };

it("passes the result message to the provider above the list", async () => {
  const notify = vi.fn();
  const results: State[] = [{ success: "Makale onaylandı" }, { error: "Hata" }];
  let run: (state: State, data: FormData) => Promise<State> = async () => ({});
  function Card() {
    run = useNoticeAction<State>(async () => results.shift()!);
    return null;
  }
  // Rendered once and gone, like a card whose article left the list.
  renderToStaticMarkup(
    <NoticeContext.Provider value={{ notify, cardGone: () => {}, paused: false }}>
      <Card />
    </NoticeContext.Provider>,
  );
  expect(await run({}, new FormData())).toEqual({ success: "Makale onaylandı" });
  expect(notify).toHaveBeenLastCalledWith("Makale onaylandı");
  expect(await run({}, new FormData())).toEqual({ error: "Hata" });
  expect(notify).toHaveBeenLastCalledWith("");
});
