import { useEffect } from "react";
import { useData } from "../../lib/data";
import { useI18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { UserRole } from "../../lib/types";

export default function UsersLogsManager() {
  const { isSupabase, isAdmin, profiles, logs, loadUsersAndLogs, updateUserRole } = useData();
  const { notify } = useStore();
  const { lang } = useI18n();
  const isEn = lang === "en";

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
