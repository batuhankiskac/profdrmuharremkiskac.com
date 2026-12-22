"use client";

import { startTransition, useActionState, useState } from "react";
import type { FormState } from "@/app/admin/actions";
import { IMAGE_TOO_LARGE_MESSAGE, MAX_UPLOAD_BYTES } from "@/lib/validation";
import { settle } from "./settle";
import SubmitButton from "./SubmitButton";
import styles from "./AdminForm.module.css";

interface AdminActionFormProps {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  submitLabel: string;
  children: React.ReactNode;
}

export default function AdminActionForm({
  action,
  submitLabel,
  children,
}: AdminActionFormProps) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(
    (state, formData) => settle(() => action(state, formData)),
    {},
  );
  const [clientError, setClientError] = useState<string | null>(null);
  const error = clientError ?? state.error;

  // Form action yerine onSubmit kullanılır; böylece hata durumunda React
  // formu sıfırlamaz ve girilen içerik kaybolmaz.
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    // Sunucu gövde sınırına takılmadan önce büyük görseller burada reddedilir.
    const image = formData.get("image");
    if (image instanceof File && image.size > MAX_UPLOAD_BYTES) {
      setClientError(IMAGE_TOO_LARGE_MESSAGE);
      return;
    }
    // Without a chosen file the browser sends a nameless empty one.
    if (image instanceof File && image.name && image.size === 0) {
      setClientError("Seçilen görsel dosyası boş. Lütfen dosyayı yeniden indirip seçin ya da başka bir görsel kullanın.");
      return;
    }
    setClientError(null);
    startTransition(() => formAction(formData));
  };

  return (
    <form onSubmit={handleSubmit} className={styles.form}>
      {children}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <SubmitButton className={styles.button} pending={pending}>
        {submitLabel}
      </SubmitButton>
    </form>
  );
}
