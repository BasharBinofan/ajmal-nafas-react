import { useEffect, useState } from "react";
import { downloadCsv } from "../../lib/csv";
import { useData } from "../../lib/data";
import { useI18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { MessageStatus, Order, OrderStatus, PaymentStatus } from "../../lib/types";
import ConfirmDialog, { ConfirmState } from "../ConfirmDialog";
import { IconBox, IconDownload, IconInbox, IconMessage } from "../Icons";

function formatCustomerWa(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.startsWith("05") && digits.length === 10) return `966${digits.slice(1)}`;
  if (digits.startsWith("5") && digits.length === 9) return `966${digits}`;
  return digits;
}

export default function InboxManager() {
  const {
    orders,
    messages,
    settings,
    loadAdminInbox,
    updateOrderStatus,
    deleteOrder,
    updateMessageStatus,
    deleteMessage,
  } = useData();
  const { notify } = useStore();
  const { lang, trText, t } = useI18n();
  const isEn = lang === "en";
  const currency = trText(settings.currency, settings.currencyEn);

  const [subTab, setSubTab] = useState<"orders" | "messages">("orders");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>("");
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  useEffect(() => {
    loadAdminInbox();
  }, [loadAdminInbox]);

  const orderLabels: Record<OrderStatus, string> = {
    new: t("status_new"),
    processing: t("status_processing"),
    completed: t("status_completed"),
    cancelled: t("status_cancelled"),
  };

  const payLabels: Record<PaymentStatus, string> = isEn
    ? { unpaid: "Unpaid", paid: "Paid", failed: "Failed", refunded: "Refunded" }
    : { unpaid: "غير مدفوع", paid: "مدفوع", failed: "فشل الدفع", refunded: "مسترجع" };

  const msgLabels: Record<MessageStatus, string> = isEn
    ? { new: "New", read: "Read", archived: "Archived" }
    : { new: "جديدة", read: "مقروءة", archived: "مؤرشفة" };

  const filteredOrders = orders.filter((o) => {
    if (orderStatusFilter && o.status !== orderStatusFilter) return false;
    const q = orderSearch.trim().toLowerCase();
    if (!q) return true;
    return `${o.id} ${o.customer_name} ${o.phone} ${o.city}`.toLowerCase().includes(q);
  });

  const exportOrdersCsv = () => {
    downloadCsv(
      `orders-${new Date().toISOString().slice(0, 10)}.csv`,
      ["ID", "Customer", "Phone", "City", "Address", "Payment Method", "Payment Status", "Status", "Coupon", "Shipping", "Discount", "Total", "Created At"],
      filteredOrders.map((o) => [
        o.id,
        o.customer_name,
        o.phone,
        o.city,
        o.address,
        o.payment_method || "",
        o.payment_status || "unpaid",
        o.status,
        o.coupon_code || "",
        o.shipping_fee ?? 0,
        o.discount ?? 0,
        o.total,
        o.created_at,
      ])
    );
    notify(isEn ? "Orders exported" : "تم تصدير الطلبات");
  };

  const printOrder = (o: Order) => {
    const win = window.open("", "_blank", "width=640,height=780");
    if (!win) return;
    const storeTitle = trText(settings.storeName, settings.storeNameEn);
    const logoHtml = settings.logoUrl
      ? `<img src="${settings.logoUrl}" alt="${storeTitle}" style="max-height:48px;object-fit:contain;margin-bottom:8px" />`
      : "";
    const rows = o.items
      .map(
        (it) =>
          `<tr><td>${it.name}${it.variant ? ` (${trText(it.variant)})` : ""}</td><td>${it.qty}</td><td>${it.price !== null ? `${it.price * it.qty} ${currency}` : "—"}</td></tr>`
      )
      .join("");
    const vatRate = settings.vatRate ?? 15;
    const vatAmount = Math.round((o.total * vatRate / (100 + vatRate)) * 100) / 100;
    win.document.write(`<!doctype html><html dir="${isEn ? "ltr" : "rtl"}" lang="${lang}"><head><meta charset="utf-8"><title>#${o.id}</title>
      <style>
        body{font-family:Cairo,Tahoma,sans-serif;padding:28px;color:#1b2421}
        .head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f2a24;padding-bottom:14px;margin-bottom:16px}
        .meta{font-size:13px;color:#4f5d58;line-height:1.7}
        table{width:100%;border-collapse:collapse;margin:18px 0}
        th,td{border:1px solid #d7dcd9;padding:9px 10px;text-align:start;font-size:14px}
        th{background:#f3f6f4}
        .totals{border-top:1px solid #d7dcd9;padding-top:12px;text-align:end;line-height:1.8}
        .foot{margin-top:24px;padding-top:12px;border-top:1px dashed #ccc;font-size:12px;color:#666;text-align:center}
      </style>
      </head><body>
      <div class="head">
        <div>${logoHtml}<h2 style="margin:0">${storeTitle}</h2></div>
        <div class="meta"><strong>#${o.id}</strong><br>${new Date(o.created_at).toLocaleString(isEn ? "en-US" : "ar-SA")}</div>
      </div>
      <div class="meta">
        <strong>${o.customer_name}</strong> | ${o.phone}<br>
        ${[o.city, o.address].filter(Boolean).join(" — ")}<br>
        ${o.neighborhood ? `${isEn ? "Neighborhood" : "الحي"}: ${o.neighborhood}<br>` : ""}
        ${o.delivery_tier ? `${isEn ? "Delivery" : "التوصيل"}: ${o.delivery_tier} • ${o.delivery_distance_km ?? ""} km<br>` : ""}
        ${trText(o.payment_method || "")} (${payLabels[o.payment_status ?? "unpaid"]}) • ${orderLabels[o.status]}
      </div>
      <table><thead><tr><th>${isEn ? "Product" : "المنتج"}</th><th>${isEn ? "Qty" : "الكمية"}</th><th>${isEn ? "Price" : "السعر"}</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="totals">
        <div>${t("shipping")}: ${o.shipping_fee ?? 0} ${currency}</div>
        ${o.discount ? `<div>${t("discount")} (${o.coupon_code || ""}): −${o.discount} ${currency}</div>` : ""}
        <div>${isEn ? "VAT included" : "الضريبة المشمولة"} (${vatRate}%): ${vatAmount} ${currency}</div>
        <h3 style="margin:6px 0">${t("total")}: ${o.total} ${currency}</h3>
      </div>
      <div class="foot">${settings.whatsapp ? `WhatsApp: ${settings.whatsapp}` : ""} ${settings.email ? `• ${settings.email}` : ""}</div>
      <script>window.print();</script></body></html>`);
    win.document.close();
  };

  const newOrders = orders.filter((o) => o.status === "new").length;
  const procOrders = orders.filter((o) => o.status === "processing").length;
  const doneOrders = orders.filter((o) => o.status === "completed").length;

  return (
    <div className="form-stack">
      <div className="admin-subtabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "orders"}
          className={`tab-btn${subTab === "orders" ? " on" : ""}`}
          onClick={() => setSubTab("orders")}
        >
          <IconBox size={15} />
          <span>{isEn ? `Orders (${orders.length})` : `الطلبات (${orders.length})`}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === "messages"}
          className={`tab-btn${subTab === "messages" ? " on" : ""}`}
          onClick={() => setSubTab("messages")}
        >
          <IconInbox size={15} />
          <span>{isEn ? `Contact Messages (${messages.length})` : `رسائل التواصل (${messages.length})`}</span>
        </button>
      </div>

      {subTab === "orders" && (
        <div className="form-stack">
          <div className="kpis">
            <div className="kpi"><span>{isEn ? "Total Orders" : "إجمالي الطلبات"}</span><strong>{orders.length}</strong></div>
            <div className="kpi"><span>{t("status_new")}</span><strong>{newOrders}</strong></div>
            <div className="kpi"><span>{t("status_processing")}</span><strong>{procOrders}</strong></div>
            <div className="kpi"><span>{t("status_completed")}</span><strong>{doneOrders}</strong></div>
          </div>

          <div className="panel form-stack">
            <div className="admin-form-head">
              <h3>{isEn ? `Incoming Orders (${filteredOrders.length})` : `الطلبات الواردة (${filteredOrders.length})`}</h3>
              <div className="table-acts">
                <input
                  type="search"
                  placeholder={isEn ? "Search name, phone, ID..." : "بحث بالاسم أو الجوال أو الرقم..."}
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                />
                <select value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)}>
                  <option value="">{t("all")}</option>
                  {(Object.keys(orderLabels) as OrderStatus[]).map((st) => (
                    <option key={st} value={st}>{orderLabels[st]}</option>
                  ))}
                </select>
                <button type="button" className="btn ghost" onClick={exportOrdersCsv} disabled={!filteredOrders.length}>
                  <IconDownload size={15} />
                  <span>{t("export_csv")}</span>
                </button>
              </div>
            </div>

            {!filteredOrders.length ? (
              <p style={{ color: "var(--muted)" }}>{isEn ? "No matching orders." : "لا توجد طلبات مطابقة."}</p>
            ) : (
              <div className="inbox-list">
                {filteredOrders.map((o) => (
                  <div key={o.id} className="subbox">
                    <div className="admin-form-head">
                      <div>
                        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                          <strong>{o.customer_name}</strong> — <span>{o.phone}</span>
                          <span className={`badge ${o.status === "completed" ? "ok" : o.status === "cancelled" ? "warn" : "accent"}`}>
                            {orderLabels[o.status]}
                          </span>
                          <span className={`badge ${o.payment_status === "paid" ? "ok" : ""}`}>
                            {payLabels[o.payment_status ?? "unpaid"]}
                          </span>
                        </div>
                        <div className="muted-sm">
                          #{o.id} • {new Date(o.created_at).toLocaleString(isEn ? "en-US" : "ar-SA")}
                          {o.city ? ` • ${o.city}` : ""}
                          {o.payment_method ? ` • ${trText(o.payment_method)}` : ""}
                        </div>
                      </div>
                      <div className="table-acts">
                        <select
                          value={o.status}
                          onChange={async (e) => {
                            await updateOrderStatus(o.id, e.target.value as OrderStatus);
                            notify(isEn ? "Order status updated" : "تم تحديث حالة الطلب");
                          }}
                        >
                          {(Object.keys(orderLabels) as OrderStatus[]).map((st) => (
                            <option key={st} value={st}>{orderLabels[st]}</option>
                          ))}
                        </select>
                        <select
                          value={o.payment_status ?? "unpaid"}
                          onChange={async (e) => {
                            await updateOrderStatus(o.id, o.status, e.target.value as PaymentStatus);
                            notify(isEn ? "Payment status updated" : "تم تحديث حالة الدفع");
                          }}
                        >
                          {(Object.keys(payLabels) as PaymentStatus[]).map((ps) => (
                            <option key={ps} value={ps}>{payLabels[ps]}</option>
                          ))}
                        </select>
                        <button type="button" className="btn ghost" onClick={() => printOrder(o)}>
                          {isEn ? "Print" : "طباعة"}
                        </button>
                        {(() => {
                          const waPhone = formatCustomerWa(o.phone);
                          if (!waPhone) return null;
                          const msgText = isEn
                            ? `Hello ${o.customer_name}, your order #${o.id} status is now: ${orderLabels[o.status]}.`
                            : `مرحبًا ${o.customer_name}، تحديث طلبك #${o.id} في ${trText(settings.storeName, settings.storeNameEn)}: الحالة الحالية (${orderLabels[o.status]}).`;
                          return (
                            <a
                              className="btn ghost"
                              href={`https://wa.me/${waPhone}?text=${encodeURIComponent(msgText)}`}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <IconMessage size={14} />
                              <span>{t("send_status_whatsapp")}</span>
                            </a>
                          );
                        })()}
                        <button
                          type="button"
                          className="btn ghost danger-btn"
                          onClick={() =>
                            setConfirmState({
                              title: isEn ? "Delete Order" : "حذف الطلب",
                              message: isEn ? `Delete order #${o.id}?` : `حذف الطلب #${o.id}؟`,
                              confirmLabel: isEn ? "Delete" : "حذف",
                              danger: true,
                              onConfirm: async () => {
                                await deleteOrder(o.id);
                                notify(isEn ? "Order deleted" : "تم حذف الطلب");
                              },
                            })
                          }
                        >
                          {isEn ? "Delete" : "حذف"}
                        </button>
                      </div>
                    </div>
                    {o.address && <div className="muted-sm">{t("address")}: {o.address}</div>}
                    {o.notes && <div className="muted-sm">{o.notes}</div>}
                    <ul className="order-items-mini">
                      {o.items.map((it, idx) => (
                        <li key={idx}>
                          {it.name} {it.variant ? `(${trText(it.variant)})` : ""} × {it.qty}
                          {it.price !== null ? ` (${it.price * it.qty} ${currency})` : ""}
                        </li>
                      ))}
                    </ul>
                    <div className="muted-sm">
                      {t("shipping")}: {o.shipping_fee ?? 0} {currency}
                      {o.discount ? ` • ${t("discount")} (${o.coupon_code || ""}): ${o.discount} ${currency}` : ""}
                      {o.payment_ref ? ` • Ref: ${o.payment_ref}` : ""}
                    </div>
                    <strong>{t("total")}: {o.total} {currency}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === "messages" && (
        <div className="panel form-stack">
          <h3>{isEn ? `Contact Messages (${messages.length})` : `رسائل التواصل (${messages.length})`}</h3>
          {!messages.length ? (
            <p style={{ color: "var(--muted)" }}>{isEn ? "No messages yet." : "لا توجد رسائل حتى الآن."}</p>
          ) : (
            <div className="inbox-list">
              {messages.map((m) => (
                <div key={m.id} className="subbox">
                  <div className="admin-form-head">
                    <div>
                      <strong>{m.name}</strong> {m.phone && <span>— {m.phone}</span>}
                      <div className="muted-sm">{new Date(m.created_at).toLocaleString(isEn ? "en-US" : "ar-SA")}</div>
                    </div>
                    <div className="table-acts">
                      <select
                        value={m.status}
                        onChange={async (e) => {
                          await updateMessageStatus(m.id, e.target.value as MessageStatus);
                          notify(isEn ? "Message updated" : "تم تحديث حالة الرسالة");
                        }}
                      >
                        {(Object.keys(msgLabels) as MessageStatus[]).map((st) => (
                          <option key={st} value={st}>{msgLabels[st]}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn ghost danger-btn"
                        onClick={() =>
                          setConfirmState({
                            title: isEn ? "Delete Message" : "حذف الرسالة",
                            message: isEn ? "Delete this message?" : "حذف هذه الرسالة؟",
                            confirmLabel: isEn ? "Delete" : "حذف",
                            danger: true,
                            onConfirm: async () => {
                              await deleteMessage(m.id);
                              notify(isEn ? "Message deleted" : "تم حذف الرسالة");
                            },
                          })
                        }
                      >
                        {isEn ? "Delete" : "حذف"}
                      </button>
                    </div>
                  </div>
                  <p style={{ whiteSpace: "pre-line" }}>{m.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <ConfirmDialog state={confirmState} onClose={() => setConfirmState(null)} />
    </div>
  );
}
