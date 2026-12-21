"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { settle } from "./settle";
import styles from "./ApprovalActions.module.css";

type ActionState = { error?: string; success?: string };

export const NoticeContext = createContext<(message: string) => void>(() => {});

// A successful action removes its own card from the refreshed list, and the
// card's message with it. The message is therefore kept above the list.
export function ActionNoticeProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState("");
  return (
    <NoticeContext.Provider value={setMessage}>
      <p className={message ? styles.success : undefined} role="status">
        {message}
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
  const notify = useContext(NoticeContext);
  return useCallback(
    async (state: State, formData: FormData) => {
      const result = (await settle(() => action(state, formData))) as State;
      notify(result.success ?? "");
      return result;
    },
    [action, notify],
  );
}
