import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CategoryArtwork, IconShield, PaymentBadges } from "../components/Icons";
import { calculateOrderTotals, calculateRiyadhDelivery, validateCoupon } from "../lib/commerce";
import { useData } from "../lib/data";
import { useI18n } from "../lib/i18n";
import { useStore } from "../lib/store";
import { Coupon, Order } from "../lib/types";

function readSavedCustomer(): { name?: string; phone?: string; city?: string; address?: string } {
  try {
    return JSON.parse(localStorage.getItem("an_last_customer") || "{}");
  } catch {
    return {};
  }
}

export default function Checkout() {
  const nav = useNavigate();
  const { cart, setQty, removeCart, clearCart, notify } = useStore();
  const {
    isSupabase,
    products,
    coupons,
    settings,
    paymentProvider,
    submitOrder,
    createOnlinePayment,
    verifyOnlinePayment,
  } = useData();
  const { t, trText, prodName, lang } = useI18n();
  const savedCust = readSavedCustomer();

  const [customerName, setCustomerName] = useState(savedCust.name ?? "");
  const [phone, setPhone] = useState(savedCust.phone ?? "");
  const [city] = useState("الرياض");
  const [neighborhood, setNeighborhood] = useState(savedCust.city?.trim() || "");
  const [address, setAddress] = useState(savedCust.address ?? "");
  const [notes, setNotes] = useState("");
  const [gps, setGps] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [deliverySlot, setDeliverySlot] = useState("");

  const paymentOptions = [
    ...(settings.onlinePaymentEnabled ? [settings.onlinePaymentLabel] : []),
    ...settings.paymentMethods,
  ];
  const [paymentMethod, setPaymentMethod] = useState(paymentOptions[0] || "الدفع عند الاستلام");
  const [paymentGateway, setPaymentGateway] = useState<"moyasar" | "tap">(
    paymentProvider === "tap" ? "tap" : "moyasar"
  );

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sandboxOrder, setSandboxOrder] = useState<Order | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const currency = trText(settings.currency, settings.currencyEn);
  const detailed = cart
    .map((entry) => {
      const product = products.find((p) => p.id === entry.id);
      return product ? { ...entry, product } : null;
    })
    .filter((x): x is { id: string; variant?: string; qty: number; product: NonNullable<typeof products[number]> } => Boolean(x));

  const basePricing = calculateOrderTotals({
    items: detailed.map((d) => ({ price: d.product.price, qty: d.qty })),
    coupon: appliedCoupon,
    shippingFee: 0,
    freeShippingOver: 0,
  });
  const selectedNeighborhood = settings.neighborhoods.find((n) => n.id === neighborhood);
  const delivery = selectedNeighborhood
    ? calculateRiyadhDelivery(
        basePricing.subtotal - basePricing.discount,
        selectedNeighborhood,
        settings.storeLatitude,
        settings.storeLongitude
      )
    : null;
  const subtotal = basePricing.subtotal;
  const discount = basePricing.discount;
  const shippingFee = delivery?.ok ? delivery.fee : 0;
  const total = Math.max(0, subtotal - discount + shippingFee);

  const isOnlineSelected = settings.onlinePaymentEnabled && paymentMethod === settings.onlinePaymentLabel;

  const locateCustomer = () => {
    if (!navigator.geolocation) {
      setErr(lang === "en" ? "Location is not supported." : "تحديد الموقع غير مدعوم.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGps({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocating(false);
      },
      () => {
        setErr(lang === "en" ? "Could not get your location." : "تعذر تحديد موقعك.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const sendPhoneOtp = async () => {
    setErr(lang === "en"
      ? "Server-side phone verification is not configured."
      : "التحقق من الهاتف عبر الخادم غير مُعدّ بعد.");
  };

  const applyCoupon = () => {
    const res = validateCoupon(couponInput, coupons, subtotal);
    if (!res.ok) {
      setAppliedCoupon(null);
      if (res.reason === "invalid") setCouponMsg(t("coupon_invalid"));
      else if (res.reason === "min_order") setCouponMsg(t("coupon_min", { min: res.minOrder ?? 0, currency }));
      return;
    }
    setAppliedCoupon(res.coupon);
    setCouponMsg(
      res.coupon.type === "percent"
        ? t("coupon_applied_pct", { v: res.coupon.value })
        : t("coupon_applied_fixed", { v: res.coupon.value, currency })
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!detailed.length) return;
    if (!deliverySlot) {
      setErr(lang === "en" ? "Choose a delivery window." : "اختر وقت التوصيل.");
      return;
    }
    if (settings.phoneOtpEnabled) {
      setErr(lang === "en"
        ? "Phone verification must be completed by the server before checkout."
        : "يجب إكمال التحقق من الهاتف عبر الخادم قبل إتمام الطلب.");
      return;
    }
    if (!selectedNeighborhood || !delivery?.ok) {
      setErr(lang === "en" ? "Delivery is available within Riyadh only." : "التوصيل داخل الرياض فقط.");
      return;
    }
    setErr(null);
    setSubmitting(true);
    try {
      try {
        localStorage.setItem(
          "an_last_customer",
          JSON.stringify({
            name: customerName.trim(),
            phone: phone.trim(),
            city: selectedNeighborhood?.name ?? "",
            address: address.trim(),
          })
        );
      } catch {}
      const created = await submitOrder({
        customer_name: customerName.trim(),
        phone: phone.trim(),
        city: city.trim(),
        address: `${selectedNeighborhood?.name ?? ""}${address.trim() ? ` - ${address.trim()}` : ""}`,
        notes: notes.trim(),
        payment_method: paymentMethod,
        payment_status: "unpaid",
        coupon_code: appliedCoupon?.code,
        shipping_fee: shippingFee,
        discount,
        neighborhood: selectedNeighborhood?.id,
        delivery_distance_km: delivery.ok ? delivery.distanceKm : undefined,
        delivery_tier: delivery.ok ? delivery.tier : undefined,
        delivery_slot: deliverySlot || undefined,
        latitude: gps?.latitude,
        longitude: gps?.longitude,
        delivery_window: delivery.ok
          ? delivery.window === "today_before_4"
            ? "4–8 مساءً"
            : delivery.window === "today_or_tomorrow"
              ? "4–8 مساءً / 8–11 مساءً"
              : "8–11 مساءً"
          : undefined,
        items: detailed.map((d) => ({
          id: d.product.id,
          name: prodName(d.product),
          variant: d.variant,
          price: d.product.price,
          qty: d.qty,
        })),
        total,
      });
      try {
        const count = Number(localStorage.getItem("an_checkout_count") || "0");
        localStorage.setItem("an_checkout_count", String(count + 1));
      } catch {}

      if (isOnlineSelected) {
        const selectedProvider =
          paymentProvider === "both" ? paymentGateway : paymentProvider;
        if (isSupabase && (selectedProvider === "tap" || selectedProvider === "moyasar")) {
          const callback = `${window.location.origin}/payment/callback?orderId=${encodeURIComponent(created.id)}&provider=${encodeURIComponent(selectedProvider)}`;
          const session = await createOnlinePayment(created.id, selectedProvider, callback);
          if (session.url) {
            clearCart();
            window.location.href = session.url;
            return;
          }
        }

        clearCart();
        setSandboxOrder(created);
        return;
      }

      clearCart();
      notify(t("order_received"));
      nav(`/payment/callback?orderId=${encodeURIComponent(created.id)}&mode=cod`);
    } catch (e: any) {
      setErr(e?.message || "Error");
    } finally {
      setSubmitting(false);
    }
  };

  const simulateSandboxPayment = async (success: boolean) => {
    if (!sandboxOrder) return;
    if (success) {
      await verifyOnlinePayment(sandboxOrder.id, `DEMO-PAY-${Date.now().toString().slice(-6)}`, "sandbox");
      notify(t("payment_success"));
    }
    nav(`/payment/callback?orderId=${encodeURIComponent(sandboxOrder.id)}&status=${success ? "paid" : "failed"}`);
  };

  return (
    <div className="wrap" style={{ paddingBlock: "36px 80px" }}>
      <p className="crumb"><Link to="/">{t("home")}</Link> / {t("checkout_title")}</p>
      <h1 style={{ fontSize: "clamp(1.8rem,4vw,2.6rem)", marginBottom: 16 }}>{t("checkout_h1")}</h1>

      <div className="checkout-steps" aria-label="Checkout progress">
        <span className={`checkout-step${!sandboxOrder ? " on" : ""}`}>{t("checkout_step_1")}</span>
        <span className={`checkout-step${!sandboxOrder ? " on" : ""}`}>{t("checkout_step_2")}</span>
        <span className={`checkout-step${sandboxOrder ? " on" : ""}`}>{t("checkout_step_3")}</span>
      </div>

      {sandboxOrder ? (
        <div className="panel form-stack" style={{ maxWidth: 520, margin: "0 auto" }}>
          <h2>{t("sandbox_title")}</h2>
          <p className="muted-sm">{t("sandbox_desc", { id: sandboxOrder.id, total: sandboxOrder.total, currency })}</p>
          <div className="row" style={{ justifyContent: "flex-start" }}>
            <button type="button" className="btn" onClick={() => simulateSandboxPayment(true)}>
              {t("sandbox_pass")}
            </button>
            <button type="button" className="btn ghost danger-btn" onClick={() => simulateSandboxPayment(false)}>
              {t("sandbox_fail")}
            </button>
          </div>
        </div>
      ) : !detailed.length ? (
        <div className="panel empty">
          <p>{t("cart_empty")}</p>
          <Link className="btn" to="/products" style={{ marginTop: 14 }}>{t("browse_products")}</Link>
        </div>
      ) : (
        <div className="checkout-grid">
          <form className="panel form-stack" onSubmit={handleSubmit}>
            <h2>{t("customer_delivery_title")}</h2>
            {err && <p className="notice err">{err}</p>}
            <div className="form-grid">
              <label>
                <span>{t("full_name_req")}</span>
                <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} required />
              </label>
              <label>
                <span>{t("phone_req")}</span>
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="05xxxxxxxx" required />
              </label>
              <label>
                <span>{t("city")}</span>
                <input value={city} readOnly />
              </label>
              <label>
                <span>{lang === "en" ? "Neighborhood *" : "الحي *"}</span>
                <select value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} required>
                  <option value="">اختر الحي</option>
                  {settings.neighborhoods.map((n) => (
                    <option key={n.id} value={n.id}>{lang === "en" ? n.nameEn || n.name : n.name}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>{t("address_detail")}</span>
                <input value={address} onChange={(e) => setAddress(e.target.value)} />
              </label>
            </div>
            {settings.allowGpsLocation && (
              <div className="row" style={{ justifyContent: "flex-start" }}>
                <button type="button" className="btn ghost" onClick={locateCustomer} disabled={locating}>
                  {locating
                    ? (lang === "en" ? "Locating…" : "جاري تحديد الموقع…")
                    : (lang === "en" ? "Use my current location" : "استخدم موقعي الحالي")}
                </button>
                {gps && <small className="muted-sm">{gps.latitude.toFixed(5)}, {gps.longitude.toFixed(5)}</small>}
              </div>
            )}
            {settings.phoneOtpEnabled && (
              <p className="notice err">
                {lang === "en"
                  ? "Checkout is locked until server-side phone verification is configured."
                  : "سيبقى إتمام الطلب مقفلاً حتى إعداد التحقق من الهاتف عبر الخادم."}
              </p>
            )}
            <label>
              <span>{t("driver_notes")}</span>
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>

            <h2 style={{ marginTop: 8 }}>{t("payment_method_title")}</h2>
            <div className="form-stack" style={{ gap: 8 }}>
              {paymentOptions.map((opt) => (
                <label key={opt} className={`pay-option${paymentMethod === opt ? " on" : ""}`}>
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === opt}
                    onChange={() => setPaymentMethod(opt)}
                  />
                  <span>{trText(opt, opt === settings.onlinePaymentLabel ? settings.onlinePaymentLabelEn : undefined)}</span>
                </label>
              ))}
              {isOnlineSelected && paymentProvider === "both" && (
                <div className="form-grid" role="radiogroup" aria-label={lang === "en" ? "Payment gateway" : "بوابة الدفع"}>
                  <label className={`pay-option${paymentGateway === "moyasar" ? " on" : ""}`}>
                    <input
                      type="radio"
                      name="paymentGateway"
                      checked={paymentGateway === "moyasar"}
                      onChange={() => setPaymentGateway("moyasar")}
                    />
                    Moyasar
                  </label>
                  <label className={`pay-option${paymentGateway === "tap" ? " on" : ""}`}>
                    <input
                      type="radio"
                      name="paymentGateway"
                      checked={paymentGateway === "tap"}
                      onChange={() => setPaymentGateway("tap")}
                    />
                    Tap
                  </label>
                </div>
              )}
            </div>

            {delivery && (
              delivery.ok ? (
                <p className="notice">
                  {lang === "en"
                    ? `Riyadh delivery: ${delivery.tier} zone, ${delivery.distanceKm.toFixed(1)} km. Fee ${delivery.fee} SAR${delivery.freeShipping ? " (free shipping)" : ""}.`
                    : `توصيل الرياض: شريحة ${delivery.tier === "near" ? "قريبة" : delivery.tier === "medium" ? "متوسطة" : "بعيدة"}، المسافة ${delivery.distanceKm.toFixed(1)} كم. الرسوم ${delivery.fee} ر.س${delivery.freeShipping ? " — شحن مجاني" : ""}.`}
                </p>
              ) : (
                <p className="notice err">{lang === "en" ? "Delivery within Riyadh only" : "التوصيل داخل الرياض فقط"}</p>
              )
            )}

            {delivery?.ok && (
              <label>
                <span>{lang === "en" ? "Delivery window" : "وقت التوصيل"}</span>
                <select value={deliverySlot} onChange={(e) => setDeliverySlot(e.target.value)} required>
                  <option value="">اختر الفترة</option>
                  {["4–8 مساءً", "8–11 مساءً"].map((slot) => {
                    const capacity = settings.deliveryWindowCapacity[slot] ?? 20;
                    return (
                      <option key={slot} value={slot} disabled={capacity <= 0}>
                        {slot}{capacity <= 0 ? ` — ${lang === "en" ? "Full" : "مكتمل"}` : ""}
                      </option>
                    );
                  })}
                </select>
              </label>
            )}

            <button
              className="btn"
              type="submit"
              disabled={submitting || !delivery?.ok}
              style={{ marginTop: 8 }}
            >
              {submitting
                ? t("submitting")
                : isOnlineSelected
                  ? t("proceed_to_pay", { total, currency })
                  : t("confirm_order_btn", { total, currency })}
            </button>
            <div className="checkout-trust-row">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--muted)", fontSize: ".82rem" }}>
                <IconShield size={15} style={{ color: "var(--accent)" }} />
                {t("secure_checkout_badge")}
              </span>
              <PaymentBadges codLabel={lang === "en" ? "COD" : "عند الاستلام"} />
            </div>
          </form>

          <aside className="panel form-stack" style={{ height: "fit-content" }}>
            <h2>{t("order_summary")}</h2>
            <ul className="cart-list">
              {detailed.map(({ product, variant, qty }) => (
                <li key={`${product.id}-${variant || ""}`} className="cart-item">
                  <div className="cart-thumb">
                    {product.images[0] ? (
                      <img src={product.images[0]} alt={prodName(product)} />
                    ) : (
                      <CategoryArtwork category={product.category} size={42} />
                    )}
                  </div>
                  <div className="cart-meta">
                    <strong>{prodName(product)}</strong>
                    {variant && <small className="muted-sm">{t("option_label")} {trText(variant)}</small>}
                    <small>{product.price !== null ? `${product.price} ${currency}` : t("price_later")}</small>
                    <div className="qty-row">
                      <button type="button" className="qty-btn" onClick={() => setQty(product.id, qty - 1, variant)}>−</button>
                      <span>{qty}</span>
                      <button type="button" className="qty-btn" onClick={() => setQty(product.id, qty + 1, variant)}>+</button>
                      <button type="button" className="link-danger" onClick={() => removeCart(product.id, variant)}>{t("remove")}</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="url-add" style={{ minWidth: 0 }}>
              <input placeholder={t("coupon_placeholder")} value={couponInput} onChange={(e) => setCouponInput(e.target.value)} />
              <button type="button" className="btn ghost" onClick={applyCoupon}>{t("apply")}</button>
            </div>
            {couponMsg && <small style={{ color: appliedCoupon ? "var(--ok)" : "var(--danger)" }}>{couponMsg}</small>}

            <div className="cart-summary form-stack" style={{ gap: 8 }}>
              <div className="sum-row" style={{ fontSize: ".95rem", color: "var(--muted)" }}>
                <span>{t("subtotal")}</span>
                <span>{subtotal} {currency}</span>
              </div>
              <div className="sum-row" style={{ fontSize: ".95rem", color: "var(--muted)" }}>
                <span>{t("shipping")}</span>
                <span>{shippingFee === 0 ? t("free") : `${shippingFee} ${currency}`}</span>
              </div>
              {discount > 0 && (
                <div className="sum-row" style={{ fontSize: ".95rem", color: "var(--ok)" }}>
                  <span>{t("discount")} ({appliedCoupon?.code})</span>
                  <span>−{discount} {currency}</span>
                </div>
              )}
              <div className="sum-row">
                <span>{t("final_total")}</span>
                <strong>{total} {currency}</strong>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
