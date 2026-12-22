"use client";

import { useActionState, useContext } from "react";
import { unscheduleArticleAction, type FormState } from "@/app/admin/actions";
import { NoticeContext, useNoticeAction } from "./ActionNotice";
import SubmitButton from "./SubmitButton";
import styles from "./ApprovalActions.module.css";

type StateWithSuccess = FormState & { success?: string };

export function UnscheduleForm({ id }: { id: string }) {
  const [state, formAction, pending] = useActionState<
    StateWithSuccess,
    FormData
  >(useNoticeAction<StateWithSuccess>(unscheduleArticleAction), {});

  const { paused } = useContext(NoticeContext);

  return (
    <form action={formAction} className={styles.actions}>
      <input type="hidden" name="id" value={id} />
      <SubmitButton
        className={styles.reject}
        pendingText="Geri alınıyor..."
        pending={pending}
        disabled={paused}
      >
        Sıraya geri al
      </SubmitButton>
      {state.error && (
        <p className={styles.error} role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}

export default UnscheduleForm;
