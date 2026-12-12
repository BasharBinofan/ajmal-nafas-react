import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useData } from "../lib/data";
import { useI18n } from "../lib/i18n";

export default function PaymentCallback() {
  const [sp] = useSearchParams();
  const orderId = sp.get("orderId") || "";
  const paymentId = sp.get("id") || sp.get("tap_id") || "";
  const provider = sp.get("provider") || "moyasar";
  const statusParam = sp.get("status") || "";
  const mode = sp.get("mode") || "";

  const { verifyOnlinePayment, orders, settings } = useData();
  const { t, trText } = useI18n();
  const [verifying, setVerifying] = useState(Boolean(paymentId && orderId));
  const [paid, setPaid] = useState(statusParam === "paid");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!paymentId || !orderId) return;
    setVerifying(true);
    verifyOnlinePayment(orderId, paymentId, provider)
      .then((res) => setPaid(res.paid))
      .catch((e: any) => setErr(e?.message || "Error"))
      .finally(() => setVerifying(false));
  }, [paymentId, orderId, provider, verifyOnlinePayment]);

  const order = orders.find((o) => o.id === orderId);
  const failed = statusParam === "failed" || (Boolean(paymentId) && !verifying && !paid);
  const currency = trText(settings.currency, settings.currencyEn);
  const waNum = settings.whatsapp.replace(/[^0-9]/g, "");
  const waOrderUrl =
    waNum && orderId
      ? `https://wa.me/${waNum}?text=${encodeURIComponent(
          `${trText(settings.storeName, settings.storeNameEn)}\n#${orderId}${order ? `\n${t("total")}: ${order.total} ${currency}` : ""}`
        )}`
      : null;

  return (
    <div className="wrap" style={{ paddingBlock: "56px 84px" }}>
      <div className="panel form-stack" style={{ maxWidth: 560, margin: "0 auto", textAlign: "center" }}>
        {verifying ? (
          <>
            <h1>{t("verifying_payment")}</h1>
            <p className="muted-sm">{t("please_wait")}</p>
          </>
        ) : failed ? (
          <>
            <div className="status-icon err">✕</div>
            <h1>{t("payment_failed")}</h1>
            <p style={{ color: "var(--muted)" }}>{err || t("payment_failed_desc")}</p>
            <div className="row">
              <Link className="btn" to="/checkout">{t("retry")}</Link>
              <Link className="btn ghost" to="/">{t("back_home")}</Link>
            </div>
          </>
        ) : (
          <>
            <div className="status-icon ok">✓</div>
            <h1>{mode === "cod" ? t("order_received") : t("payment_success")}</h1>
            <p style={{ color: "var(--muted)" }}>
              {t("order_number")} <strong>#{orderId || "—"}</strong>
            </p>
            {order && (
              <p className="muted-sm">
                {t("total")}: <strong>{order.total} {currency}</strong> • {t("keep_order_id")}
              </p>
            )}
            <div className="row" style={{ flexWrap: "wrap" }}>
              <Link className="btn" to={`/track?id=${encodeURIComponent(orderId)}`}>{t("nav_track")}</Link>
              {waOrderUrl && (
                <a className="btn ghost" href={waOrderUrl} target="_blank" rel="noreferrer">
                  {t("send_order_whatsapp")}
                </a>
              )}
              {paid && orderId && (
                <Link className="btn ghost" to={`/invoice/${encodeURIComponent(orderId)}`}>
                  {t("print_receipt")}
                </Link>
              )}
              <Link className="btn ghost" to="/products">{t("continue_shopping")}</Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
