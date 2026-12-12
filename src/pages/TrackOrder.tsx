import { FormEvent, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { IconTruck } from "../components/Icons";
import { useData } from "../lib/data";
import { useI18n } from "../lib/i18n";
import { Order, OrderStatus } from "../lib/types";

export default function TrackOrder() {
  const [sp] = useSearchParams();
  const { trackOrder, settings } = useData();
  const { t, trText, lang } = useI18n();

  const [orderId, setOrderId] = useState(sp.get("id") || "");
  const [phoneLast4, setPhoneLast4] = useState("");
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [found, setFound] = useState<Order | null>(null);

  const steps: { key: OrderStatus; label: string }[] = [
    { key: "new", label: t("step_received") },
    { key: "processing", label: t("step_processing") },
    { key: "completed", label: t("step_completed") },
  ];

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSearched(true);
    try {
      const res = await trackOrder(orderId, phoneLast4);
      setFound(res);
    } finally {
      setLoading(false);
    }
  };

  const activeIdx = found ? steps.findIndex((s) => s.key === found.status) : -1;
  const currency = trText(settings.currency, settings.currencyEn);

  return (
    <div className="wrap" style={{ paddingBlock: "40px 80px" }}>
      <p className="crumb"><Link to="/">{t("home")}</Link> / {t("nav_track")}</p>
      <div className="panel form-stack" style={{ maxWidth: 680, margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div className="trust-icon">
            <IconTruck size={20} />
          </div>
          <div>
            <h1>{t("track_title")}</h1>
            <p className="muted-sm">{t("track_desc")}</p>
          </div>
        </div>

        <form className="form-grid" onSubmit={onSubmit}>
          <label>
            <span>{t("order_id_req")}</span>
            <input value={orderId} onChange={(e) => setOrderId(e.target.value)} placeholder="ORD-123456" required />
          </label>
          <label>
            <span>{t("phone_last4_req")}</span>
            <input
              value={phoneLast4}
              onChange={(e) => setPhoneLast4(e.target.value)}
              placeholder="5678"
              maxLength={10}
              required
            />
          </label>
          <div style={{ display: "flex", alignItems: "flex-end" }}>
            <button className="btn" type="submit" disabled={loading} style={{ width: "100%" }}>
              {loading ? t("searching") : t("track_btn")}
            </button>
          </div>
        </form>

        {searched && !loading && !found && (
          <p className="notice err">{t("track_not_found")}</p>
        )}

        {found && (
          <div className="subbox" style={{ marginTop: 8 }}>
            <div className="admin-form-head">
              <div>
                <strong>#{found.id}</strong>
                <div className="muted-sm">
                  {found.customer_name} • {new Date(found.created_at).toLocaleString(lang === "en" ? "en-US" : "ar-SA")}
                </div>
              </div>
              <span className="badge accent">
                {found.payment_status === "paid" ? t("paid") : t("unpaid_cod")}
              </span>
            </div>

            {found.status === "cancelled" ? (
              <p className="notice err">{t("order_cancelled")}</p>
            ) : (
              <div className="timeline">
                {steps.map((st, idx) => (
                  <div key={st.key} className={`timeline-step${idx <= activeIdx ? " on" : ""}`}>
                    <div className="dot">{idx <= activeIdx ? "✓" : idx + 1}</div>
                    <span>{st.label}</span>
                  </div>
                ))}
              </div>
            )}

            <ul className="order-items-mini">
              {found.items.map((it, idx) => (
                <li key={idx}>
                  {it.name} {it.variant ? `(${trText(it.variant)})` : ""} × {it.qty}
                </li>
              ))}
            </ul>
            <strong>{t("total")}: {found.total} {currency}</strong>
          </div>
        )}
      </div>
    </div>
  );
}
