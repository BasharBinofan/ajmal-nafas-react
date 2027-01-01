import { FormEvent, ReactNode, useEffect, useState } from "react";
import ConfirmDialog, { ConfirmState } from "../components/ConfirmDialog";
import {
  IconBell,
  IconBox,
  IconClose,
  IconDashboard,
  IconExternal,
  IconInbox,
  IconLayers,
  IconMenu,
  IconSettings,
  IconTag,
  IconUsers,
  IconUser,
} from "../components/Icons";
import CatalogManager from "../components/admin/CatalogManager";
import CouponsManager from "../components/admin/CouponsManager";
import InboxManager from "../components/admin/InboxManager";
import OverviewDashboard from "../components/admin/OverviewDashboard";
import ProductsManager from "../components/admin/ProductsManager";
import SiteSettingsManager from "../components/admin/SiteSettingsManager";
import UsersLogsManager from "../components/admin/UsersLogsManager";
import AdminProfileSettings from "../components/admin/AdminProfileSettings";
import { useData } from "../lib/data";
import { useI18n } from "../lib/i18n";
import { useStore } from "../lib/store";
import { ThemeName, UserRole } from "../lib/types";

type Tab = "overview" | "products" | "catalog" | "coupons" | "site" | "inbox" | "users" | "profile";

export default function Admin() {
  const {
    isSupabase,
    profile,
    isStaff,
    isAdmin,
    products,
    categories,
    coupons,
    orders,
    messages,
    settings,
    activeTheme,
    setVisitorTheme,
    resetDemoData,
    signIn,
    signOut,
  } = useData();
  const { notify, toast } = useStore();
  const { t, trText, toggleLang, lang } = useI18n();
  const isEn = lang === "en";

  const [tab, setTab] = useState<Tab>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminVerifiedThisVisit, setAdminVerifiedThisVisit] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authErr, setAuthErr] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.role === "support" && tab !== "inbox" && tab !== "profile") {
      setTab("inbox");
    }
  }, [profile?.role, tab]);

  useEffect(() => {
    document.title = `${t("admin_title")} | ${trText(settings.storeName, settings.storeNameEn)}`;
  }, [t, trText, settings.storeName, settings.storeNameEn]);

  const handleAdminSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setAuthErr(null);
    setAuthBusy(true);
    try {
      await signIn(email.trim() || profile?.email || "", password);
      setPassword("");
      setAdminVerifiedThisVisit(true);
    } catch (err: any) {
      setAuthErr(isEn ? "Sign-in failed. Check your credentials." : "فشل تسجيل الدخول. تحقق من بياناتك.");
    } finally {
      setAuthBusy(false);
    }
  };

  if (isSupabase && (!profile || !adminVerifiedThisVisit)) {
    return (
      <div className="admin-login-wrap">
        <form className="panel form-stack admin-login-card" onSubmit={handleAdminSignIn}>
          <div className="admin-form-head">
            <span className="badge accent">{t("admin_portal")}</span>
            <button type="button" className="icon lang-btn" onClick={toggleLang} aria-label={t("lang_switch_label")}>
              {t("lang_switch")}
            </button>
          </div>
          <h1>{t("admin_signin_title")}</h1>
          <p style={{ color: "var(--muted)" }}>
            {profile
              ? (isEn ? "Re-enter your password to access the admin panel." : "أعد إدخال كلمة المرور لفتح لوحة الإدارة.")
              : t("admin_signin_desc")}
          </p>
          {authErr && <p className="notice err">{authErr}</p>}
          <label>
            <span>{t("email")} *</span>
            <input
              type="email"
              value={email || profile?.email || ""}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label>
            <span>{t("password_label")} *</span>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={12} />
          </label>
          <button className="btn" type="submit" disabled={authBusy}>
            {authBusy ? t("submitting") : t("sign_in")}
          </button>
          <a className="btn ghost" href="/" target="_blank" rel="noreferrer" style={{ textAlign: "center" }}>
            {t("open_store_tab")}
          </a>
        </form>
        {toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}
      </div>
    );
  }

  if (isSupabase && !isStaff) {
    return (
      <div className="admin-login-wrap">
        <div className="panel form-stack admin-login-card" style={{ textAlign: "center" }}>
          <span className="badge accent" style={{ alignSelf: "center" }}>{t("admin_portal")}</span>
          <h1>{isEn ? "Insufficient Permissions" : "صلاحيات غير كافية"}</h1>
          <p style={{ color: "var(--muted)" }}>
            {isEn
              ? `Your current role (${profile?.role}) cannot access admin tools. Ask the administrator to assign the appropriate role.`
              : `حسابك الحالي (${profile?.role}) لا يملك صلاحية الإدارة. تواصل مع المدير العام لتحديد صلاحية مناسبة.`}
          </p>
          <div className="row">
            <button type="button" className="btn ghost" onClick={() => signOut()}>{t("sign_out")}</button>
            <a className="btn" href="/" target="_blank" rel="noreferrer">{t("open_store_tab")}</a>
          </div>
        </div>
        {toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}
      </div>
    );
  }

  const publishedCount = products.filter((p) => p.published).length;
  const lowStockCount = products.filter((p) => p.stock !== null && p.stock <= 5).length;
  const newOrdersCount = orders.filter((o) => o.status === "new").length;
  const newMsgsCount = messages.filter((m) => m.status === "new").length;
  const inboxTotal = orders.length + messages.length;

  const navItems: { id: Tab; label: string; icon: ReactNode; badge?: number }[] = [
    { id: "overview", label: t("tab_overview"), icon: <IconDashboard size={17} /> },
    { id: "products", label: t("tab_products"), icon: <IconBox size={17} />, badge: products.length },
    { id: "catalog", label: t("tab_catalog"), icon: <IconLayers size={17} />, badge: categories.length },
    { id: "coupons", label: t("tab_coupons"), icon: <IconTag size={17} /> },
    { id: "site", label: t("tab_site"), icon: <IconSettings size={17} /> },
    { id: "inbox", label: isEn ? "Orders & Messages" : "الطلبات والرسائل", icon: <IconInbox size={17} />, badge: inboxTotal },
    { id: "users", label: t("tab_users"), icon: <IconUsers size={17} /> },
    { id: "profile", label: isEn ? "My account & security" : "حسابي والأمان", icon: <IconUser size={17} /> },
  ];
  const canManageEmployees = isAdmin || profile?.role === "content_manager";
  const visibleNavItems = navItems.filter((item) => {
    if (item.id === "users") return canManageEmployees;
    if (profile?.role === "support") return item.id === "inbox" || item.id === "profile";
    return true;
  });

  const themeOptions: { key: ThemeName; label: string }[] = [
    { key: "green", label: t("theme_green") },
    { key: "amber", label: t("theme_amber") },
    { key: "light", label: t("theme_light") },
  ];

  const activeNav = visibleNavItems.find((n) => n.id === tab);
  const roleLabels: Record<UserRole, string> = isEn
    ? { customer: "Customer", admin: "Administrator", content_manager: "Content Manager", support: "Support" }
    : { customer: "عميل", admin: "مدير عام", content_manager: "مدير محتوى", support: "دعم فني" };

  return (
    <div className="admin-shell">
      <aside className={`admin-sidebar${sidebarOpen ? " open" : ""}`}>
        <div className="admin-brand-box">
          <div className="admin-form-head">
            <strong>{trText(settings.storeName, settings.storeNameEn)}</strong>
            <button
              type="button"
              className="icon admin-mobile-toggle"
              aria-label={t("close")}
              onClick={() => setSidebarOpen(false)}
            >
              <IconClose size={18} />
            </button>
          </div>
          <span className="badge accent">{t("admin_portal")}</span>
        </div>

        <nav className="admin-nav" aria-label={t("admin_title")}>
          {visibleNavItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-nav-btn${tab === item.id ? " on" : ""}`}
              onClick={() => {
                setTab(item.id);
                setSidebarOpen(false);
              }}
            >
              <span className="admin-nav-title">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && <span className="admin-nav-badge">{item.badge}</span>}
            </button>
          ))}
        </nav>

        <div className="admin-sidebar-foot">
          <div className="admin-form-head">
            <button
              type="button"
              className="btn ghost"
              style={{ padding: "6px 12px", fontSize: ".84rem" }}
              onClick={toggleLang}
            >
              {t("lang_switch")}
            </button>
            <div className="theme-inline">
              {themeOptions.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={activeTheme === opt.key}
                  onClick={() => setVisitorTheme(opt.key)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <a className="btn ghost" href="/" target="_blank" rel="noreferrer" style={{ textAlign: "center" }}>
            <IconExternal size={15} />
            <span>{t("open_store_tab")}</span>
          </a>

          {!isSupabase ? (
            <button
              type="button"
              className="btn ghost danger-btn"
              onClick={() =>
                setConfirmState({
                  title: t("reset_defaults"),
                  message: isEn
                    ? "Reset all demo products, orders, and settings to defaults?"
                    : "إعادة ضبط جميع المنتجات والطلبات والإعدادات للوضع الافتراضي؟",
                  confirmLabel: t("reset_defaults"),
                  danger: true,
                  onConfirm: () => {
                    resetDemoData();
                    notify(isEn ? "Defaults restored" : "تمت استعادة البيانات الافتراضية");
                  },
                })
              }
            >
              {t("reset_defaults")}
            </button>
          ) : (
            <button type="button" className="btn ghost" onClick={() => signOut()}>{t("sign_out")}</button>
          )}
        </div>
      </aside>

      <main className="admin-main">
        <div className="admin-topbar">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              type="button"
              className="btn ghost admin-mobile-toggle"
              style={{ padding: "8px 10px" }}
              aria-label={t("menu")}
              onClick={() => setSidebarOpen((v) => !v)}
            >
              <IconMenu size={18} />
            </button>
            <div>
              <small className="muted-sm">{t("admin_title")}</small>
              <h1>{activeNav?.label}</h1>
            </div>
          </div>
          <div className="admin-alerts">
            {newOrdersCount > 0 && (
              <button type="button" className="badge accent btn-badge" onClick={() => setTab("inbox")}>
                <IconBell size={13} /> {t("new_orders_alert", { n: newOrdersCount })}
              </button>
            )}
            {lowStockCount > 0 && (
              <button type="button" className="badge warn btn-badge" onClick={() => setTab("products")}>
                {t("low_stock_alert", { n: lowStockCount })}
              </button>
            )}
            <div className="admin-identity">
              <span className="admin-identity-name" title={profile?.email || undefined}>
                <IconUser size={15} />
                <span>
                  {isSupabase
                    ? (profile?.full_name || profile?.email || "Supabase Cloud")
                    : isEn ? "Local Mode" : "الوضع المحلي"}
                </span>
              </span>
              {isSupabase && profile && (
                <span className={`admin-role-chip role-${profile.role}`}>
                  {roleLabels[profile.role]}
                </span>
              )}
            </div>
            <a className="btn ghost" href="/" target="_blank" rel="noreferrer">
              <IconExternal size={15} />
              <span>{t("open_store_tab")}</span>
            </a>
          </div>
        </div>

        {!isSupabase && (
          <p className="notice" style={{ marginBottom: 20 }}>
            {isEn ? (
              <>Running in <strong>Local Mode</strong> (images and edits are saved in your browser). Connect Supabase in <code>.env</code> for cloud sync.</>
            ) : (
              <>تعمل لوحة التحكم بشكل مستقل في <strong>الوضع المحلي</strong> (تُحفظ الصور والتعديلات في المتصفح). عند ربط Supabase عبر ملف <code>.env</code> تنتقل البيانات تلقائيًا للسحابة.</>
            )}
          </p>
        )}

        <div className="kpis" style={{ marginBottom: 24 }}>
          <div className="kpi"><span>{isEn ? "Total / Published Products" : "إجمالي المنتجات / المنشور"}</span><strong>{products.length} / {publishedCount}</strong></div>
          <div className="kpi"><span>{t("nav_categories")}</span><strong>{categories.length}</strong></div>
          <div className="kpi"><span>{isEn ? "Active Coupons" : "أكواد الخصم الفعالة"}</span><strong>{coupons.filter((c) => c.active).length}</strong></div>
          <div className="kpi"><span>{isEn ? "New Orders / Messages" : "طلبات / رسائل جديدة"}</span><strong>{newOrdersCount} / {newMsgsCount}</strong></div>
        </div>

        {tab === "overview" && <OverviewDashboard />}
        {tab === "products" && <ProductsManager />}
        {tab === "catalog" && <CatalogManager />}
        {tab === "coupons" && <CouponsManager />}
        {tab === "site" && <SiteSettingsManager />}
        {tab === "inbox" && <InboxManager />}
        {tab === "users" && <UsersLogsManager />}
        {tab === "profile" && <AdminProfileSettings />}
      </main>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
      <ConfirmDialog state={confirmState} onClose={() => setConfirmState(null)} />
    </div>
  );
}
