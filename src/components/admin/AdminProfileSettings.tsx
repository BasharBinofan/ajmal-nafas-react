import { FormEvent, useEffect, useState } from "react";
import { useData } from "../../lib/data";
import { useI18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";

export default function AdminProfileSettings() {
  const { profile, updateOwnProfileName, changeOwnPassword } = useData();
  const { lang } = useI18n();
  const { notify } = useStore();
  const isEn = lang === "en";

  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setFullName(profile?.full_name ?? "");
  }, [profile?.full_name]);

  const saveName = async (event: FormEvent) => {
    event.preventDefault();
    const name = fullName.trim();
    if (name.length < 2 || name.length > 120) {
      setError(isEn ? "Name must be between 2 and 120 characters." : "يجب أن يكون الاسم بين حرفين و120 حرفًا.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await updateOwnProfileName(name);
      notify(isEn ? "Name updated" : "تم تحديث الاسم");
    } catch {
      setError(isEn ? "Could not update your name." : "تعذر تحديث الاسم.");
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (newPassword.length < 12) {
      setError(isEn ? "New password must be at least 12 characters." : "يجب ألا تقل كلمة المرور الجديدة عن 12 حرفًا.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(isEn ? "The new passwords do not match." : "كلمتا المرور الجديدتان غير متطابقتين.");
      return;
    }

    setBusy(true);
    try {
      await changeOwnPassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      notify(isEn ? "Password changed" : "تم تغيير كلمة المرور");
    } catch (reason) {
      setError(reason instanceof Error
        ? reason.message
        : (isEn ? "Could not change your password." : "تعذر تغيير كلمة المرور."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="two-col">
      {error && <p className="notice err" style={{ gridColumn: "1 / -1" }}>{error}</p>}
      <form className="panel form-stack" onSubmit={saveName}>
        <h3>{isEn ? "Administrator profile" : "الملف الشخصي للمدير"}</h3>
        <label>
          <span>{isEn ? "Account email" : "البريد الإلكتروني للحساب"}</span>
          <input type="email" value={profile?.email ?? ""} readOnly />
        </label>
        <label>
          <span>{isEn ? "Display name" : "اسم العرض"}</span>
          <input
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            minLength={2}
            maxLength={120}
            required
          />
        </label>
        <button className="btn" type="submit" disabled={busy}>
          {isEn ? "Save name" : "حفظ الاسم"}
        </button>
      </form>

      <form className="panel form-stack" onSubmit={savePassword}>
        <h3>{isEn ? "Change password" : "تغيير كلمة المرور"}</h3>
        <p className="muted-sm">
          {isEn
            ? "Confirm your current password. Use at least 12 characters for the new password."
            : "أكد كلمة المرور الحالية، واختر كلمة مرور جديدة من 12 حرفًا على الأقل."}
        </p>
        <label>
          <span>{isEn ? "Current password" : "كلمة المرور الحالية"}</span>
          <input
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            required
          />
        </label>
        <label>
          <span>{isEn ? "New password" : "كلمة المرور الجديدة"}</span>
          <input
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            minLength={12}
            required
          />
        </label>
        <label>
          <span>{isEn ? "Confirm new password" : "تأكيد كلمة المرور الجديدة"}</span>
          <input
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            minLength={12}
            required
          />
        </label>
        <button className="btn" type="submit" disabled={busy}>
          {isEn ? "Change password" : "تغيير كلمة المرور"}
        </button>
      </form>
    </div>
  );
}
