"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { settle } from "./settle";
import styles from "./ApprovalActions.module.css";

type ActionState = { error?: string; success?: string };

// The next card moves under the finger that just approved this one. Its buttons
// ignore taps until a moment after the finished card has left the list, so a
// second tap does not act on another article.
const PAUSE_MS = 1500;
const LONGEST_PAUSE_MS = 15_000;

export const NoticeContext = createContext<{
  notify: (message: string) => void;
  cardGone: () => void;
  paused: boolean;
}>({ notify: () => {}, cardGone: () => {}, paused: false });

// A successful action removes its own card from the refreshed list, and the
// card's message with it. The message is therefore kept above the list.
export function ActionNoticeProvider({ children }: { children: React.ReactNode }) {
  const [notice, setNotice] = useState({ message: "", count: 0 });
  const [paused, setPaused] = useState(false);
  const element = useRef<HTMLParagraphElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const resumeAfter = useCallback((delay: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setPaused(false), delay);
  }, []);
  const goneAt = useRef(0);
  const cardGone = useCallback(() => {
    goneAt.current = Date.now();
    resumeAfter(PAUSE_MS);
  }, [resumeAfter]);
  const notify = useCallback((message: string) => {
    setNotice(({ count }) => ({ message, count: count + 1 }));
    setPaused(message !== "");
  }, []);

  // The list can be much longer than the screen; show what has happened.
  useEffect(() => {
    if (!notice.message) return;
    // The card may have left together with the message.
    const gone = Date.now() - goneAt.current < PAUSE_MS;
    resumeAfter(gone ? PAUSE_MS : LONGEST_PAUSE_MS);
    // Someone typing a note on another card is not interrupted.
    if (document.activeElement?.matches("textarea, input")) return;
    element.current?.scrollIntoView({ block: "center", behavior: "instant" });
  }, [notice, resumeAfter]);

  return (
    <NoticeContext.Provider value={{ notify, cardGone, paused }}>
      <p ref={element} className={notice.message ? styles.success : undefined} role="status">
        {/* A new element is announced again even if the text is the same. */}
        <span key={notice.count}>{notice.message}</span>
      </p>
      {children}
    </NoticeContext.Provider>
  );
}

// Wraps a server action so that its success message reaches the provider even
// when the calling component is gone by the time the action finishes.
export function useNoticeAction<State extends ActionState>(
  action: (state: State, formData: FormData) => Promise<State>,
) {
  const { notify, cardGone } = useContext(NoticeContext);
  useEffect(() => cardGone, [cardGone]);
  return useCallback(
    async (state: State, formData: FormData) => {
      const result = (await settle(() => action(state, formData))) as State;
      notify(result.success ?? "");
      return result;
    },
    [action, notify],
  );
}
