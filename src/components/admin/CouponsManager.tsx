import { FormEvent, useState } from "react";
import { useData } from "../../lib/data";
import { useI18n } from "../../lib/i18n";
import { useStore } from "../../lib/store";
import ConfirmDialog, { ConfirmState } from "../ConfirmDialog";

export default function CouponsManager() {
  const { coupons, settings, saveCoupon, deleteCoupon } = useData();
  const { notify } = useStore();
  const { lang, trText } = useI18n();
  const isEn = lang === "en";
  const currency = trText(settings.currency);

  const [code, setCode] = useState("");
  const [type, setType] = useState<"percent" | "fixed">("percent");
  const [value, setValue] = useState("10");
  const [minOrder, setMinOrder] = useState("0");
  const [expiresAt, setExpiresAt] = useState("");
  const [maxUses, setMaxUses] = useState("");
  const [oncePerPhone, setOncePerPhone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setErr(null);
    try {
      await saveCoupon({
        code: code.trim().toUpperCase(),
        type,
        value: Number(value) || 0,
        minOrder: Number(minOrder) || 0,
        active: true,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        maxUses: maxUses ? Number(maxUses) : null,
        usedCount: 0,
        oncePerPhone,
      });
      notify(isEn ? "Promo code added" : "تمت إضافة كود الخصم");
      setCode("");
    } catch (e: any) {
      setErr(e?.message || "Error");
    }
  };

  return (
    <div className="two-col">
      <form className="panel form-stack" onSubmit={handleAdd}>
        <h3>{isEn ? "Create Promo Code" : "إنشاء كود خصم جديد"}</h3>
        {err && <p className="notice err">{err}</p>}
        <label>
          <span>{isEn ? "Code *" : "الكود *"}</span>
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="WELCOME10" required />
        </label>
        <div className="form-grid">
          <label>
            <span>{isEn ? "Discount Type" : "نوع الخصم"}</span>
            <select value={type} onChange={(e) => setType(e.target.value as "percent" | "fixed")}>
              <option value="percent">{isEn ? "Percentage (%)" : "نسبة مئوية (%)"}</option>
              <option value="fixed">{isEn ? `Fixed (${currency})` : `مبلغ ثابت (${currency})`}</option>
            </select>
          </label>
          <label>
            <span>{isEn ? "Value" : "قيمة الخصم"}</span>
            <input type="number" min="1" step="0.01" value={value} onChange={(e) => setValue(e.target.value)} required />
          </label>
          <label>
            <span>{isEn ? `Min Order (${currency})` : `الحد الأدنى للطلب (${currency})`}</span>
            <input type="number" min="0" step="0.01" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} />
          </label>
          <label>
            <span>{isEn ? "Expiry" : "تاريخ الانتهاء"}</span>
            <input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          </label>
          <label>
            <span>{isEn ? "Maximum Uses" : "عدد الاستخدامات"}</span>
            <input type="number" min="1" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} placeholder="غير محدود" />
          </label>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input type="checkbox" checked={oncePerPhone} onChange={(e) => setOncePerPhone(e.target.checked)} />
          <span>{isEn ? "One use per phone number" : "مرة واحدة لكل رقم جوال"}</span>
        </label>
        <button className="btn" type="submit">{isEn ? "Add Coupon" : "إضافة الكوبون"}</button>
      </form>

      <div className="panel form-stack">
        <h3>{isEn ? `Active & Past Coupons (${coupons.length})` : `الأكواد الحالية (${coupons.length})`}</h3>
        {!coupons.length ? (
          <p style={{ color: "var(--muted)" }}>{isEn ? "No promo codes yet." : "لا توجد أكواد خصم."}</p>
        ) : (
          <ul className="simple-list">
            {coupons.map((c) => (
              <li key={c.id}>
                <div>
                  <strong>{c.code}</strong>
                  <div className="muted-sm">
                    {c.type === "percent" ? `${c.value}%` : `${c.value} ${currency}`}
                    {c.minOrder > 0 ? ` • ${isEn ? "Min" : "حد أدنى"} ${c.minOrder} ${currency}` : ""}
                    {c.maxUses ? ` • ${c.usedCount ?? 0}/${c.maxUses}` : ""}
                    {c.expiresAt ? ` • ${isEn ? "Expires" : "ينتهي"} ${new Date(c.expiresAt).toLocaleDateString()}` : ""}
                  </div>
                </div>
                <div className="table-acts">
                  <button
                    type="button"
                    className={`badge btn-badge ${c.active ? "ok" : "warn"}`}
                    onClick={async () => {
                      await saveCoupon({ ...c, active: !c.active });
                      notify(isEn ? "Coupon updated" : c.active ? "تم تعطيل الكوبون" : "تم تفعيل الكوبون");
                    }}
                  >
                    {c.active ? (isEn ? "Active" : "مفعل") : (isEn ? "Disabled" : "معطل")}
                  </button>
                  <button
                    type="button"
                    className="btn ghost danger-btn"
                    onClick={() =>
                      setConfirmState({
                        title: isEn ? "Delete Coupon" : "حذف كود الخصم",
                        message: isEn ? `Delete ${c.code}?` : `حذف كود ${c.code}؟`,
                        confirmLabel: isEn ? "Delete" : "حذف",
                        danger: true,
                        onConfirm: async () => {
                          await deleteCoupon(c.id);
                          notify(isEn ? "Coupon deleted" : "تم حذف الكوبون");
                        },
                      })
                    }
                  >
                    {isEn ? "Delete" : "حذف"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <ConfirmDialog state={confirmState} onClose={() => setConfirmState(null)} />
    </div>
  );
}
