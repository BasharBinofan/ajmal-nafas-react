import { Link, useParams } from "react-router-dom";
import { useData } from "../lib/data";
import { useI18n } from "../lib/i18n";

export default function Invoice() {
  const { id } = useParams();
  const { orders, myOrders, isSupabase, settings } = useData();
  const { lang, trText } = useI18n();
  const order = (isSupabase ? myOrders : orders).find((item) => item.id === id);

  if (!order) {
    return (
      <div className="wrap" style={{ paddingBlock: 48 }}>
        <div className="panel"><p>{lang === "en" ? "Invoice not found." : "الفاتورة غير موجودة."}</p></div>
      </div>
    );
  }

  const isEn = lang === "en";
  const currency = trText(settings.currency, settings.currencyEn);
  const vatRate = settings.vatRate ?? 15;
  const vatAmount = Math.round((order.total * vatRate / (100 + vatRate)) * 100) / 100;

  return (
    <div className="wrap" style={{ maxWidth: 760, paddingBlock: 40 }}>
      <div className="panel" style={{ direction: isEn ? "ltr" : "rtl" }}>
        <div className="admin-form-head">
          <div>
            {settings.logoUrl && <img src={settings.logoUrl} alt="" style={{ maxHeight: 48 }} />}
            <h1>{trText(settings.storeName, settings.storeNameEn)}</h1>
          </div>
          <div style={{ textAlign: isEn ? "left" : "right" }}>
            <strong>{isEn ? "Tax Invoice" : "فاتورة ضريبية"}</strong>
            <div>#{order.id}</div>
            <div>{new Date(order.created_at).toLocaleString(isEn ? "en-US" : "ar-SA")}</div>
          </div>
        </div>
        <hr />
        <p><strong>{order.customer_name}</strong> — {order.phone}</p>
        <p>{order.city} — {order.address}</p>
        {order.neighborhood && <p>{isEn ? "Neighborhood" : "الحي"}: {order.neighborhood}</p>}
        <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 20 }}>
          <thead>
            <tr>
              <th style={{ borderBottom: "1px solid var(--muted)", textAlign: "start", padding: 8 }}>{isEn ? "Product" : "المنتج"}</th>
              <th style={{ borderBottom: "1px solid var(--muted)", padding: 8 }}>{isEn ? "Qty" : "الكمية"}</th>
              <th style={{ borderBottom: "1px solid var(--muted)", padding: 8 }}>{isEn ? "Amount" : "المبلغ"}</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item, index) => (
              <tr key={`${item.id}-${index}`}>
                <td style={{ borderBottom: "1px solid var(--muted)", padding: 8 }}>{item.name}{item.variant ? ` — ${item.variant}` : ""}</td>
                <td style={{ borderBottom: "1px solid var(--muted)", textAlign: "center", padding: 8 }}>{item.qty}</td>
                <td style={{ borderBottom: "1px solid var(--muted)", textAlign: "center", padding: 8 }}>{(item.price ?? 0) * item.qty} {currency}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ marginTop: 16, lineHeight: 1.8, textAlign: isEn ? "right" : "left" }}>
          <div>{isEn ? "Coupon" : "الخصم"}: {order.discount ? `${order.coupon_code || ""} — ${order.discount} ${currency}` : "0"}</div>
          <div>{isEn ? "Delivery" : "التوصيل"}: {order.shipping_fee ?? 0} {currency}</div>
          <div>{isEn ? "VAT included" : "الضريبة المشمولة"} ({vatRate}%): {vatAmount} {currency}</div>
          <h2>{isEn ? "Total" : "الإجمالي"}: {order.total} {currency}</h2>
        </div>
        <div className="row" style={{ marginTop: 20 }}>
          <button type="button" className="btn" onClick={() => window.print()}>{isEn ? "Print" : "طباعة"}</button>
          <Link className="btn ghost" to="/account">{isEn ? "My Account" : "حسابي"}</Link>
        </div>
      </div>
    </div>
  );
}
