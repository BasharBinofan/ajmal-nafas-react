import { useEffect } from "react";
import { useI18n } from "../lib/i18n";

export type ConfirmState = {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
};

export default function ConfirmDialog({
  state,
  busy = false,
  onClose,
}: {
  state: ConfirmState | null;
  busy?: boolean;
  onClose: () => void;
}) {
  const { t, lang } = useI18n();

  useEffect(() => {
    if (!state) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, busy, onClose]);

  if (!state) return null;

  return (
    <div
      className="confirm-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      onClick={() => !busy && onClose()}
    >
      <div className="confirm-modal panel form-stack" onClick={(e) => e.stopPropagation()}>
        <h3 id="confirm-title">{state.title}</h3>
        <p style={{ color: "var(--muted)" }}>{state.message}</p>
        <div className="row" style={{ justifyContent: "flex-end", marginTop: 6 }}>
          <button type="button" className="btn ghost" disabled={busy} onClick={onClose}>
            {t("cancel")}
          </button>
          <button
            type="button"
            className={`btn${state.danger ? " danger-solid" : ""}`}
            disabled={busy}
            onClick={async () => {
              await state.onConfirm();
              onClose();
            }}
          >
            {busy ? t("submitting") : state.confirmLabel || (lang === "en" ? "Confirm" : "تأكيد")}
          </button>
        </div>
      </div>
    </div>
  );
}
