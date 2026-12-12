import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { IconBox, IconUser } from "../components/Icons";
import { useData } from "../lib/data";
import { useI18n } from "../lib/i18n";
import { useStore } from "../lib/store";
import { supabase } from "../lib/supabase";
import { Order, OrderStatus } from "../lib/types";

export default function Account() {
  const {
    isSupabase,
    profile,
    myOrders,
    orders,
    settings,
    signIn,
    signUp,
    signOut,
    updateOwnProfileName,
    loadMyOrders,
  } = useData();
  const { notify, addCart, setCartOpen } = useStore();
  const { t, trText, lang } = useI18n();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [editName, setEditName] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setEditName(profile?.full_name ?? "");
    loadMyOrders();
  }, [profile, loadMyOrders]);

  const statusLabels: Record<OrderStatus, string> = {
    new: t("status_new"),
    processing: t("status_processing"),
    completed: t("status_completed"),
    cancelled: t("status_cancelled"),
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    setBusy(true);
    try {
      if (mode === "login") {
        await signIn(email.trim(), password);
      } else {
        await signUp(email.trim(), password, fullName.trim());
        setMsg("Account created.");
      }
    } catch (e: any) {
      setErr(mode === "login"
        ? (lang === "en" ? "Sign-in failed. Check your credentials." : "فشل تسجيل الدخول. تحقق من بياناتك.")
        : (lang === "en" ? "Could not create the account." : "تعذر إنشاء الحساب."));
    } finally {
      setBusy(false);
    }
  };

  const handleSaveName = async (e: FormEvent) => {
    e.preventDefault();
    if (!editName.trim()) return;
    try {
      await updateOwnProfileName(editName.trim());
      notify(t("save_name"));
    } catch (e: any) {
      setErr(e?.message || "Error");
    }
  };

  const handleResetPassword = async () => {
    if (!supabase || !email.trim()) {
      setErr(lang === "en" ? "Enter your email first." : "أدخل بريدك الإلكتروني أولاً.");
      return;
    }
    setErr(null);
    setBusy(true);
    try {
      const { error: rErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/account`,
      });
      if (rErr) throw rErr;
      setMsg(t("reset_email_sent"));
    } catch (e: any) {
      setErr(e?.message || "Error");
    } finally {
      setBusy(false);
    }
  };

  const handleReorder = (o: Order) => {
    for (const item of o.items) {
      addCart(item.id, item.qty, item.variant);
    }
    setCartOpen(true);
  };

  const displayedOrders = isSupabase ? myOrders : orders;
  const currency = trText(settings.currency, settings.currencyEn);
  const loyaltyPoints = settings.loyaltyEnabled
    ? Math.floor(
        displayedOrders
          .filter((order) => order.payment_status === "paid")
          .reduce((sum, order) => sum + Number(order.total || 0) * settings.loyaltyPointsPerSar, 0)
      )
    : 0;

  return (
    <div className="wrap" style={{ paddingBlock: "40px 72px" }}>
      <p className="crumb"><Link to="/">{t("home")}</Link> / {t("account")}</p>

      <div className="two-col">
        <div className="panel">
          {!isSupabase ? (
            <div className="form-stack">
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div className="trust-icon"><IconUser size={20} /></div>
                <h1>{t("account")}</h1>
              </div>
              <p style={{ color: "var(--muted)" }}>
                {lang === "en"
                  ? "Orders placed on this device appear in your order history alongside the tracking page."
                  : "تظهر طلباتك المسجلة على هذا الجهاز في سجل الطلبات، كما يمكنك متابعة أي طلب عبر صفحة تتبع الطلب."}
              </p>
              <Link className="btn" to="/track" style={{ textAlign: "center" }}>{t("nav_track")}</Link>
            </div>
          ) : profile ? (
            <div className="form-stack">
              <h1>{t("welcome_user")} {profile.full_name || profile.email}</h1>
              <p style={{ color: "var(--muted)" }}>{t("email")}: {profile.email}</p>
              <p style={{ color: "var(--muted)" }}>{t("role_label")}: {profile.role}</p>
              {settings.loyaltyEnabled && (
                <p className="badge accent" style={{ alignSelf: "flex-start" }}>
                  {lang === "en" ? "Loyalty points" : "نقاط الولاء"}: {loyaltyPoints}
                </p>
              )}
              <form className="url-add" onSubmit={handleSaveName}>
                <input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder={t("full_name")} />
                <button className="btn ghost" type="submit">{t("save_name")}</button>
              </form>
              <div className="row" style={{ justifyContent: "flex-start" }}>
                <button className="btn ghost" onClick={() => signOut()}>{t("sign_out")}</button>
              </div>
            </div>
          ) : (
            <form className="form-stack" onSubmit={onSubmit}>
              <div className="tabs" style={{ margin: 0 }}>
                <button type="button" className={mode === "login" ? "tab-btn on" : "tab-btn"} onClick={() => setMode("login")}>
                  {t("sign_in")}
                </button>
                <button type="button" className={mode === "register" ? "tab-btn on" : "tab-btn"} onClick={() => setMode("register")}>
                  {t("register")}
                </button>
              </div>
              {msg && <p className="notice ok">{msg}</p>}
              {err && <p className="notice err">{err}</p>}
              {mode === "register" && (
                <label>
                  <span>{t("full_name")}</span>
                  <input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                </label>
              )}
              <label>
                <span>{t("email_label")}</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </label>
              <label>
                <span>{t("password_label")}</span>
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={12} />
              </label>
              <button className="btn" type="submit" disabled={busy}>
                {busy ? t("submitting") : mode === "login" ? t("sign_in_btn") : t("register_btn")}
              </button>
              {mode === "login" && (
                <button
                  type="button"
                  className="btn ghost"
                  style={{ fontSize: ".85rem" }}
                  onClick={handleResetPassword}
                >
                  {t("forgot_password")}
                </button>
              )}
            </form>
          )}
        </div>

        <div className="panel form-stack">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <IconBox size={20} style={{ color: "var(--accent)" }} />
            <h2>{t("my_orders", { n: displayedOrders.length })}</h2>
          </div>
          {!displayedOrders.length ? (
            <p style={{ color: "var(--muted)" }}>{t("no_orders_yet")}</p>
          ) : (
            <div className="inbox-list">
              {displayedOrders.map((o) => (
                <div key={o.id} className="subbox">
                  <div className="admin-form-head">
                    <strong>#{o.id}</strong>
                    <span className="badge accent">{statusLabels[o.status] ?? o.status}</span>
                  </div>
                  <div className="muted-sm">{new Date(o.created_at).toLocaleString(lang === "en" ? "en-US" : "ar-SA")}</div>
                  <ul className="order-items-mini">
                    {o.items.map((it, idx) => (
                      <li key={idx}>{it.name}{it.variant ? ` (${trText(it.variant)})` : ""} × {it.qty}</li>
                    ))}
                  </ul>
                  <strong>{t("total")}: {o.total} {currency}</strong>
                  {o.neighborhood && (
                    <div className="muted-sm">
                      {lang === "en" ? "Neighborhood" : "الحي"}: {o.neighborhood}
                      {o.delivery_tier ? ` • ${o.delivery_tier}` : ""}
                    </div>
                  )}
                  <div className="table-acts" style={{ marginTop: 6 }}>
                    <Link className="btn ghost" to={`/track?id=${encodeURIComponent(o.id)}`}>
                      {t("nav_track")}
                    </Link>
                    <button type="button" className="btn ghost" onClick={() => handleReorder(o)}>
                      {t("reorder")}
                    </button>
                    {o.payment_status === "paid" && (
                      <Link className="btn ghost" to={`/invoice/${encodeURIComponent(o.id)}`}>
                        {lang === "en" ? "Invoice" : "الفاتورة"}
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
