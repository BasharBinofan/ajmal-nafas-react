import { FormEvent, useEffect, useState } from "react";
import { useData } from "../../lib/data";
import { useI18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { UserRole } from "../../lib/types";

export default function UsersLogsManager() {
  const { isSupabase, isAdmin, profiles, logs, loadUsersAndLogs, updateUserRole, addEmployee } = useData();
  const { notify } = useStore();
  const { lang } = useI18n();
  const isEn = lang === "en";
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<Exclude<UserRole, "customer">>("support");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddEmployee = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await addEmployee(email, fullName, role);
      setEmail("");
      setFullName("");
      notify(isEn ? "Employee invitation sent" : "تم إرسال دعوة الموظف");
    } catch (err: any) {
      setError(err?.message || (isEn ? "Could not add employee." : "تعذر إضافة الموظف."));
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
        {isSupabase && isAdmin && (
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
                <option value="admin">{isEn ? "Admin" : "مدير عام"}</option>
              </select>
            </label>
            <button className="btn" type="submit" disabled={busy}>
              {busy
                ? (isEn ? "Sending…" : "جارٍ الإرسال…")
                : (isEn ? "Send invitation" : "إرسال دعوة")}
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
              <li key={u.id}>
                <div>
                  <strong>{u.full_name || (isEn ? "Unnamed user" : "مستخدم بدون اسم")}</strong>
                  <div className="muted-sm">{u.id.slice(0, 8)}...</div>
                </div>
                <select
                  value={u.role}
                  disabled={!isAdmin}
                  onChange={async (e) => {
                    await updateUserRole(u.id, e.target.value as UserRole);
                    notify(isEn ? "User role updated" : "تم تحديث صلاحية المستخدم");
                  }}
                >
                  {(Object.keys(roleLabels) as UserRole[]).map((r) => (
                    <option key={r} value={r}>{roleLabels[r]}</option>
                  ))}
                </select>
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
