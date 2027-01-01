import { FormEvent, useEffect, useState } from "react";
import { useData } from "../../lib/data";
import { useI18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { UserRole } from "../../lib/types";

export default function UsersLogsManager() {
  const { isSupabase, isAdmin, profile, profiles, logs, loadUsersAndLogs, updateUserRole, addEmployee, setEmployeePassword } = useData();
  const { notify } = useStore();
  const { lang } = useI18n();
  const isEn = lang === "en";
  const canManageEmployees = isAdmin || profile?.role === "content_manager";
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<Exclude<UserRole, "customer">>("support");
  const [employeePassword, setEmployeePasswordValue] = useState("");
  const [confirmEmployeePassword, setConfirmEmployeePassword] = useState("");
  const [passwordTarget, setPasswordTarget] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [confirmResetPassword, setConfirmResetPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddEmployee = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    if (employeePassword.length < 12) {
      setError(isEn ? "Password must be at least 12 characters." : "يجب ألا تقل كلمة المرور عن 12 حرفًا.");
      return;
    }
    if (employeePassword !== confirmEmployeePassword) {
      setError(isEn ? "Passwords do not match." : "كلمتا المرور غير متطابقتين.");
      return;
    }
    setBusy(true);
    try {
      await addEmployee(email, fullName, role, employeePassword);
      setEmail("");
      setFullName("");
      setEmployeePasswordValue("");
      setConfirmEmployeePassword("");
      notify(isEn ? "Employee account created" : "تم إنشاء حساب الموظف");
    } catch (err: any) {
      setError(err?.message || (isEn ? "Could not add employee." : "تعذر إضافة الموظف."));
    } finally {
      setBusy(false);
    }
  };

  const handleSetEmployeePassword = async (event: FormEvent, userId: string) => {
    event.preventDefault();
    setError(null);
    if (resetPassword.length < 12) {
      setError(isEn ? "Password must be at least 12 characters." : "يجب ألا تقل كلمة المرور عن 12 حرفًا.");
      return;
    }
    if (resetPassword !== confirmResetPassword) {
      setError(isEn ? "Passwords do not match." : "كلمتا المرور غير متطابقتين.");
      return;
    }
    setBusy(true);
    try {
      await setEmployeePassword(userId, resetPassword);
      setPasswordTarget(null);
      setResetPassword("");
      setConfirmResetPassword("");
      notify(isEn ? "Employee password changed" : "تم تغيير كلمة مرور الموظف");
    } catch (err: any) {
      setError(err?.message || (isEn ? "Could not change password." : "تعذر تغيير كلمة المرور."));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    loadUsersAndLogs();
  }, [loadUsersAndLogs]);

  const roleLabels: Record<UserRole, string> = isEn
    ? { customer: "Customer", admin: "Admin", content_manager: "Content Manager", support: "Support" }
    : { customer: "عميل", admin: "مدير عام", content_manager: "مدير محتوى", support: "دعم فني" };

  return (
    <div className="two-col">
      <div className="panel form-stack">
        <h3>{isEn ? "Users & Roles" : "المستخدمون والصلاحيات"}</h3>
        {isSupabase && canManageEmployees && (
          <form className="form-stack" onSubmit={handleAddEmployee}>
            <h4>{isEn ? "Add Employee" : "إضافة موظف"}</h4>
            {error && <p className="notice err">{error}</p>}
            <label>
              <span>{isEn ? "Full name" : "الاسم الكامل"}</span>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </label>
            <label>
              <span>{isEn ? "Email" : "البريد الإلكتروني"}</span>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <label>
              <span>{isEn ? "Role" : "الصلاحية"}</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Exclude<UserRole, "customer">)}
              >
                <option value="support">{isEn ? "Support" : "دعم فني"}</option>
                <option value="content_manager">{isEn ? "Content Manager" : "مدير محتوى"}</option>
                {isAdmin && <option value="admin">{isEn ? "Admin" : "مدير عام"}</option>}
              </select>
            </label>
            <label>
              <span>{isEn ? "Initial password (12+ characters)" : "كلمة المرور الأولية (12 حرفًا فأكثر)"}</span>
              <input
                type="password"
                autoComplete="new-password"
                value={employeePassword}
                onChange={(e) => setEmployeePasswordValue(e.target.value)}
                minLength={12}
                required
              />
            </label>
            <label>
              <span>{isEn ? "Confirm initial password" : "تأكيد كلمة المرور الأولية"}</span>
              <input
                type="password"
                autoComplete="new-password"
                value={confirmEmployeePassword}
                onChange={(e) => setConfirmEmployeePassword(e.target.value)}
                minLength={12}
                required
              />
            </label>
            <button className="btn" type="submit" disabled={busy}>
              {busy
                ? (isEn ? "Creating…" : "جارٍ الإنشاء…")
                : (isEn ? "Create employee account" : "إنشاء حساب الموظف")}
            </button>
          </form>
        )}
        {!isSupabase ? (
          <p className="muted-sm">
            {isEn
              ? "User role management is available when connected to Supabase. In local mode, admin access is active directly."
              : "تتوفر إدارة أدوار المستخدمين عند ربط قاعدة بيانات Supabase. في الوضع المحلي يعمل المتصفح بصلاحيات مدير مباشر."}
          </p>
        ) : !profiles.length ? (
          <p className="muted-sm">{isEn ? "No users found." : "لا توجد حسابات مسجلة أو لا تملك صلاحية العرض."}</p>
        ) : (
          <ul className="simple-list">
            {profiles.map((u) => (
              <li key={u.id} className="employee-row">
                <div className="employee-row-main">
                  <div>
                  <strong>{u.full_name || (isEn ? "Unnamed user" : "مستخدم بدون اسم")}</strong>
                  <div className="muted-sm">{u.id.slice(0, 8)}...</div>
                  </div>
                  <div className="employee-row-actions">
                    <select
                      value={u.role}
                      disabled={!isAdmin}
                      onChange={async (e) => {
                        try {
                          await updateUserRole(u.id, e.target.value as UserRole);
                          notify(isEn ? "User role updated" : "تم تحديث صلاحية المستخدم");
                        } catch {
                          setError(isEn ? "Could not update user role." : "تعذر تحديث صلاحية المستخدم.");
                        }
                      }}
                    >
                      {(Object.keys(roleLabels) as UserRole[]).map((r) => (
                        <option key={r} value={r}>{roleLabels[r]}</option>
                      ))}
                    </select>
                    {u.id !== profile?.id && (isAdmin || ["support", "content_manager"].includes(u.role)) && (
                      <button
                        type="button"
                        className="btn ghost"
                        onClick={() => {
                          setPasswordTarget(passwordTarget === u.id ? null : u.id);
                          setResetPassword("");
                          setConfirmResetPassword("");
                          setError(null);
                        }}
                      >
                        {isEn ? "Set password" : "تعيين كلمة مرور"}
                      </button>
                    )}
                  </div>
                </div>
                {passwordTarget === u.id && canManageEmployees && (
                  <form className="form-grid" onSubmit={(event) => handleSetEmployeePassword(event, u.id)}>
                    <label>
                      <span>{isEn ? "New password (12+ characters)" : "كلمة المرور الجديدة (12 حرفًا فأكثر)"}</span>
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={resetPassword}
                        onChange={(event) => setResetPassword(event.target.value)}
                        minLength={12}
                        required
                      />
                    </label>
                    <label>
                      <span>{isEn ? "Confirm new password" : "تأكيد كلمة المرور الجديدة"}</span>
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={confirmResetPassword}
                        onChange={(event) => setConfirmResetPassword(event.target.value)}
                        minLength={12}
                        required
                      />
                    </label>
                    <button className="btn" type="submit" disabled={busy}>
                      {isEn ? "Save password" : "حفظ كلمة المرور"}
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="panel form-stack">
        <h3>{isEn ? `Activity Logs (${logs.length})` : `سجل النشاطات (${logs.length})`}</h3>
        {!logs.length ? (
          <p className="muted-sm">{isEn ? "No activity recorded yet." : "لا توجد نشاطات مسجلة بعد."}</p>
        ) : (
          <ul className="simple-list">
            {logs.map((l) => (
              <li key={l.id}>
                <div>
                  <strong>{l.action}</strong>
                  {l.details && <div className="muted-sm">{JSON.stringify(l.details)}</div>}
                </div>
                <small className="muted-sm">{new Date(l.created_at).toLocaleString(isEn ? "en-US" : "ar-SA")}</small>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
