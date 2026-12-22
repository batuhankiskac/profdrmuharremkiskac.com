"use client";

import { startTransition, useActionState, useContext, useState } from "react";
import {
  approveArticleAction,
  rejectArticleAction,
  type FormState,
} from "@/app/admin/actions";
import { NoticeContext, useNoticeAction } from "./ActionNotice";
import SubmitButton from "./SubmitButton";
import styles from "./ApprovalActions.module.css";

type StateWithSuccess = FormState & { success?: string };

export function ApprovalActions({ id, version }: { id: string; version: string }) {
  const [approveState, approveForm, approving] = useActionState<
    StateWithSuccess,
    FormData
  >(useNoticeAction<StateWithSuccess>(approveArticleAction), {});
  const [rejectState, rejectForm, rejecting] = useActionState<
    StateWithSuccess,
    FormData
  >(useNoticeAction<StateWithSuccess>(rejectArticleAction), {});
  const [rejectOpen, setRejectOpen] = useState(false);
  const { paused } = useContext(NoticeContext);
  const running = approving || rejecting;
  const busy = running || paused;
  const error = approveState.error ?? rejectState.error;

  // onSubmit instead of a form action: React resets the form after an action,
  // so a failed one would erase the note.
  const handleReject = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => rejectForm(formData));
  };

  return (
    <div className={styles.actions}>
      <div className={styles.row}>
        <form action={approveForm} className={styles.form}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="version" value={version} />
          <SubmitButton
            className={styles.approve}
            pendingText="Onaylanıyor..."
            pending={approving}
            disabled={busy}
          >
            Onayla
          </SubmitButton>
        </form>
        <button
          type="button"
          className={styles.reject}
          disabled={busy}
          aria-expanded={rejectOpen}
          onClick={() => setRejectOpen((open) => !open)}
        >
          Reddet
        </button>
      </div>

      {rejectOpen && (
        <form onSubmit={handleReject} className={styles.rejectForm}>
          <input type="hidden" name="id" value={id} />
          <label htmlFor={`note-${id}`}>Red notu (isteğe bağlı)</label>
          <textarea
            id={`note-${id}`}
            name="note"
            rows={3}
            placeholder="Neden reddedildiğini kısaca yazabilirsiniz."
            disabled={running}
          />
          <SubmitButton
            className={styles.confirmReject}
            pendingText="Reddediliyor..."
            pending={rejecting}
            disabled={busy}
          >
            Reddi onayla
          </SubmitButton>
        </form>
      )}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export default ApprovalActions;
