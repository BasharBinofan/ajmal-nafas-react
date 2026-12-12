import { useEffect, useState } from "react";
import { useData } from "../../lib/data";
import { useI18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import { OrderStatus } from "../../lib/types";
import ConfirmDialog, { ConfirmState } from "../ConfirmDialog";

export default function OverviewDashboard() {
  const { products, categories, orders, reviews, settings, loadAdminInbox, approveReview, deleteReview } = useData();
  const { notify } = useStore();
  const { lang, trText, catName, prodName, t } = useI18n();
  const isEn = lang === "en";
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  useEffect(() => {
    loadAdminInbox();
  }, [loadAdminInbox]);

  const statusMeta: { key: OrderStatus; label: string }[] = [
    { key: "new", label: t("status_new") },
    { key: "processing", label: t("status_processing") },
    { key: "completed", label: t("status_completed") },
    { key: "cancelled", label: t("status_cancelled") },
  ];

  const currency = trText(settings.currency, settings.currencyEn);
  const validOrders = orders.filter((o) => o.status !== "cancelled");
  const totalRevenue = validOrders.reduce((s, o) => s + Number(o.total || 0), 0);
  const avgOrder = validOrders.length ? Math.round(totalRevenue / validOrders.length) : 0;
  const paidOrders = orders.filter((o) => o.payment_status === "paid").length;
  const visits = (() => {
    try { return Number(localStorage.getItem("an_visit_count") || "0"); } catch { return 0; }
  })();
  const checkouts = (() => {
    try { return Number(localStorage.getItem("an_checkout_count") || "0"); } catch { return 0; }
  })();
  const lowStock = products.filter((p) => p.stock !== null && p.stock <= 5);
  const maxOrdersInStatus = Math.max(1, ...statusMeta.map((s) => orders.filter((o) => o.status === s.key).length));
  const maxProdsInCat = Math.max(1, ...categories.map((c) => products.filter((p) => p.category === c.slug).length));

  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString(isEn ? "en-US" : "ar-SA", { weekday: "short", day: "numeric" });
    const revenue = validOrders
      .filter((o) => (o.created_at || "").slice(0, 10) === key)
      .reduce((s, o) => s + Number(o.total || 0), 0);
    return { key, label, revenue };
  });
  const maxDailyRev = Math.max(1, ...last7Days.map((d) => d.revenue));

  const itemTotals = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const o of validOrders) {
    for (const it of o.items) {
      const existing = itemTotals.get(it.id) || { name: it.name, qty: 0, revenue: 0 };
      existing.qty += it.qty;
      existing.revenue += (it.price ?? 0) * it.qty;
      itemTotals.set(it.id, existing);
    }
  }
  const topSellers = Array.from(itemTotals.entries())
    .sort((a, b) => b[1].qty - a[1].qty)
    .slice(0, 5);
  const netRevenue = validOrders.reduce(
    (sum, order) => sum + Number(order.total || 0) - Number(order.shipping_fee || 0),
    0
  );
  const neighborhoodRevenue = new Map<string, number>();
  for (const order of validOrders) {
    const key = order.neighborhood || order.city || (isEn ? "Unknown" : "غير محدد");
    neighborhoodRevenue.set(key, (neighborhoodRevenue.get(key) ?? 0) + Number(order.total || 0));
  }
  const topNeighborhoods = Array.from(neighborhoodRevenue.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  return (
    <div className="form-stack">
      <div className="kpis">
        <div className="kpi">
          <span>{isEn ? "Total Revenue" : "إجمالي المبيعات"}</span>
          <strong>{totalRevenue} {currency}</strong>
        </div>
        <div className="kpi">
          <span>{isEn ? "Avg Order Value" : "متوسط قيمة الطلب"}</span>
          <strong>{avgOrder} {currency}</strong>
        </div>
        <div className="kpi">
          <span>{isEn ? "Paid Online Orders" : "الطلبات المدفوعة أونلاين"}</span>
          <strong>{paidOrders} / {orders.length}</strong>
        </div>
        <div className="kpi">
          <span>{isEn ? "Low Stock Alerts" : "تنبيهات انخفاض المخزون"}</span>
          <strong>{lowStock.length}</strong>
        </div>
        <div className="kpi">
          <span>{isEn ? "Visits" : "الزيارات"}</span>
          <strong>{visits}</strong>
        </div>
        <div className="kpi">
          <span>{isEn ? "Completed Checkouts" : "إتمام الطلبات"}</span>
          <strong>{checkouts}</strong>
        </div>
        <div className="kpi">
          <span>{isEn ? "Net Revenue" : "صافي المبيعات"}</span>
          <strong>{netRevenue} {currency}</strong>
        </div>
      </div>

      <div className="two-col">
        <div className="panel form-stack">
          <h3>{isEn ? "Orders by Status" : "توزيع الطلبات حسب الحالة"}</h3>
          <div className="bar-chart">
            {statusMeta.map((st) => {
              const count = orders.filter((o) => o.status === st.key).length;
              const pct = Math.round((count / maxOrdersInStatus) * 100);
              return (
                <div key={st.key} className="bar-row">
                  <span>{st.label}</span>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <strong>{count}</strong>
                </div>
              );
            })}
          </div>
        </div>

        <div className="panel form-stack">
          <h3>{isEn ? "Revenue by Neighborhood" : "المبيعات حسب الحي"}</h3>
          {!topNeighborhoods.length ? (
            <p className="muted-sm">{isEn ? "No neighborhood data yet." : "لا توجد بيانات للأحياء بعد."}</p>
          ) : (
            <ul className="simple-list">
              {topNeighborhoods.map(([name, revenue]) => (
                <li key={name}>
                  <strong>{name}</strong>
                  <span className="badge accent">{revenue} {currency}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel form-stack">
          <h3>{isEn ? "Products by Category" : "المنتجات حسب الأقسام"}</h3>
          <div className="bar-chart">
            {categories.map((c) => {
              const count = products.filter((p) => p.category === c.slug).length;
              const pct = Math.round((count / maxProdsInCat) * 100);
              return (
                <div key={c.slug} className="bar-row">
                  <span>{catName(c)}</span>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <strong>{count}</strong>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="two-col">
        <div className="panel form-stack">
          <h3>{isEn ? "Last 7 Days Revenue" : "مبيعات آخر 7 أيام"}</h3>
          <div className="bar-chart">
            {last7Days.map((day) => {
              const pct = day.revenue > 0 ? Math.max(4, Math.round((day.revenue / maxDailyRev) * 100)) : 0;
              return (
                <div key={day.key} className="bar-row" style={{ gridTemplateColumns: "110px 1fr 78px" }}>
                  <span>{day.label}</span>
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <strong>{day.revenue} {currency}</strong>
                </div>
              );
            })}
          </div>
        </div>

        <div className="panel form-stack">
          <h3>{isEn ? "Top Ordered Products" : "المنتجات الأكثر مبيعًا"}</h3>
          {!topSellers.length ? (
            <p className="muted-sm">{isEn ? "No order analytics yet." : "لا توجد مبيعات مسجلة بعد."}</p>
          ) : (
            <ul className="simple-list">
              {topSellers.map(([pid, info]) => {
                const liveProd = products.find((p) => p.id === pid);
                return (
                  <li key={pid}>
                    <strong>{liveProd ? prodName(liveProd) : trText(info.name)}</strong>
                    <span className="badge accent">× {info.qty} • {info.revenue} {currency}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {lowStock.length > 0 && (
        <div className="panel form-stack">
          <h3>{isEn ? "Low Stock Products (≤ 5)" : "منتجات قاربت على النفاد (≤ 5)"}</h3>
          <ul className="simple-list">
            {lowStock.map((p) => (
              <li key={p.id}>
                <strong>{prodName(p)}</strong>
                <span className="badge warn">{t("remaining_stock_label")}: {p.stock}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="panel form-stack">
        <h3>{isEn ? `Latest Customer Reviews (${reviews.length})` : `أحدث تقييمات العملاء (${reviews.length})`}</h3>
        {!reviews.length ? (
          <p className="muted-sm">{isEn ? "No reviews yet." : "لا توجد تقييمات بعد."}</p>
        ) : (
          <ul className="simple-list">
            {reviews.slice(0, 10).map((r) => {
              const prod = products.find((p) => p.id === r.product_id);
              return (
                <li key={r.id}>
                  <div>
                    <strong>{r.author_name}</strong>{" "}
                    <span className="rating-pill">{"★".repeat(r.rating)}</span>
                    {prod && <span className="muted-sm"> • {prodName(prod)}</span>}
                    <div className="muted-sm">{r.comment}</div>
                  </div>
                  <div className="table-acts">
                    <button
                      type="button"
                      className={`badge btn-badge ${r.approved ? "ok" : "warn"}`}
                      onClick={async () => {
                        await approveReview(r.id, !r.approved);
                        notify(isEn ? (r.approved ? "Review hidden" : "Review approved") : (r.approved ? "تم إخفاء التقييم" : "تمت الموافقة على التقييم"));
                      }}
                    >
                      {r.approved ? (isEn ? "Approved" : "موافق عليه") : (isEn ? "Approve" : "موافقة")}
                    </button>
                    <button
                      type="button"
                      className="btn ghost danger-btn"
                    onClick={() =>
                      setConfirmState({
                        title: isEn ? "Delete Review" : "حذف التقييم",
                        message: isEn ? `Delete review by ${r.author_name}?` : `حذف تقييم "${r.author_name}"؟`,
                        confirmLabel: t("remove"),
                        danger: true,
                        onConfirm: async () => {
                          await deleteReview(r.id);
                          notify(isEn ? "Review deleted" : "تم حذف التقييم");
                        },
                      })
                    }
                  >
                    {t("remove")}
                  </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <ConfirmDialog state={confirmState} onClose={() => setConfirmState(null)} />
    </div>
  );
}
