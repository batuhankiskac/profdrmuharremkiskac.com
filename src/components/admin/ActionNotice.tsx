"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { settle } from "./settle";
import styles from "./ApprovalActions.module.css";

type ActionState = { error?: string; success?: string };

// The next card moves under the finger that just approved this one. Its buttons
// ignore taps for a moment, so a second tap does not act on another article.
const PAUSE_MS = 1500;

export const NoticeContext = createContext<{
  notify: (message: string) => void;
  paused: boolean;
}>({ notify: () => {}, paused: false });

// A successful action removes its own card from the refreshed list, and the
// card's message with it. The message is therefore kept above the list.
export function ActionNoticeProvider({ children }: { children: React.ReactNode }) {
  const [notice, setNotice] = useState({ message: "", count: 0 });
  const [paused, setPaused] = useState(false);
  const element = useRef<HTMLParagraphElement>(null);
  const notify = useCallback((message: string) => {
    setNotice(({ count }) => ({ message, count: count + 1 }));
    setPaused(message !== "");
  }, []);

  // The list can be much longer than the screen; show what has happened.
  useEffect(() => {
    if (!notice.message) return;
    element.current?.scrollIntoView({ block: "center", behavior: "instant" });
    const timer = setTimeout(() => setPaused(false), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <NoticeContext.Provider value={{ notify, paused }}>
      <p ref={element} className={notice.message ? styles.success : undefined} role="status">
        {notice.message}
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
  const { notify } = useContext(NoticeContext);
  return useCallback(
    async (state: State, formData: FormData) => {
      const result = (await settle(() => action(state, formData))) as State;
      notify(result.success ?? "");
      return result;
    },
    [action, notify],
  );
}
