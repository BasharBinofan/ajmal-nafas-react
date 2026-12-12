import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { calculateOrderTotals, validateCoupon } from "../lib/commerce";
import { useData } from "../lib/data";
import { useI18n } from "../lib/i18n";
import { useStore } from "../lib/store";
import { Coupon, Order } from "../lib/types";
import { CategoryArtwork, IconTruck } from "./Icons";

export default function CartDrawer() {
  const { cart, setQty, removeCart, clearCart, cartOpen, setCartOpen, notify } = useStore();
  const { products, coupons, settings, submitOrder } = useData();
  const { t, trText, prodName } = useI18n();

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState(settings.paymentMethods[0] || "الدفع عند الاستلام");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [doneOrder, setDoneOrder] = useState<Order | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCartOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cartOpen, setCartOpen]);

  useEffect(() => {
    if (settings.paymentMethods.length && !settings.paymentMethods.includes(paymentMethod)) {
      setPaymentMethod(settings.paymentMethods[0]);
    }
  }, [settings.paymentMethods, paymentMethod]);

  if (!cartOpen) return null;

  const currency = trText(settings.currency, settings.currencyEn);
  const detailed = cart
    .map((entry) => {
      const product = products.find((p) => p.id === entry.id);
      return product ? { ...entry, product } : null;
    })
    .filter((x): x is { id: string; variant?: string; qty: number; product: NonNullable<typeof products[number]> } => Boolean(x));

  const hasUnpriced = detailed.some((item) => item.product.price === null);
  const freeThreshold = settings.freeShippingOver || 0;
  const { subtotal, discount, shippingFee, total } = calculateOrderTotals({
    items: detailed.map((d) => ({ price: d.product.price, qty: d.qty })),
    coupon: appliedCoupon,
    shippingFee: settings.shippingFee,
    freeShippingOver: freeThreshold,
  });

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

  const buildWhatsappUrl = (orderObj?: Order) => {
    const num = settings.whatsapp.replace(/[^0-9]/g, "");
    if (!num) return null;
    const lines = orderObj
      ? orderObj.items.map(
          (d) => `- ${d.name}${d.variant ? ` (${d.variant})` : ""} × ${d.qty}${d.price !== null ? ` (${d.price * d.qty} ${currency})` : ""}`
        )
      : detailed.map(
          (d) =>
            `- ${prodName(d.product)}${d.variant ? ` (${d.variant})` : ""} × ${d.qty}${d.product.price !== null ? ` (${d.product.price * d.qty} ${currency})` : ""}`
        );
    const msg = [
      orderObj ? `#${orderObj.id} (${trText(settings.storeName)}):` : `${trText(settings.storeName)}:`,
      ...lines,
      `${t("shipping")}: ${orderObj ? orderObj.shipping_fee ?? 0 : shippingFee} ${currency}`,
      (orderObj ? orderObj.discount : discount) ? `${t("discount")}: ${orderObj ? orderObj.discount : discount} ${currency}` : "",
      `${t("total")}: ${orderObj ? orderObj.total : total} ${currency}`,
      customerName ? `${customerName}` : "",
      phone ? `${phone}` : "",
      city ? `${city}` : "",
      address ? `${address}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
  };

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    if (!detailed.length) return;
    setErr(null);
    setSubmitting(true);
    try {
      const created = await submitOrder({
        customer_name: customerName.trim(),
        phone: phone.trim(),
        city: city.trim(),
        address: address.trim(),
        notes: notes.trim(),
        payment_method: paymentMethod,
        coupon_code: appliedCoupon?.code,
        shipping_fee: shippingFee,
        discount,
        items: detailed.map((d) => ({
          id: d.product.id,
          name: prodName(d.product),
          variant: d.variant,
          price: d.product.price,
          qty: d.qty,
        })),
        total,
      });
      clearCart();
      setDoneOrder(created);
      setAppliedCoupon(null);
      setCouponInput("");
      setCouponMsg(null);
      notify(t("order_received"));
    } catch (e: any) {
      setErr(e?.message || "Error");
    } finally {
      setSubmitting(false);
    }
  };

  const preSubmitWa = buildWhatsappUrl();

  return (
    <div className="drawer-backdrop" role="dialog" aria-modal="true" aria-label={t("cart")} onClick={() => setCartOpen(false)}>
      <aside className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h2>{t("cart_title", { n: detailed.reduce((s, x) => s + x.qty, 0) })}</h2>
          <div className="table-acts">
            {detailed.length > 0 && !doneOrder && (
              <button
                type="button"
                className="link-danger"
                onClick={() => {
                  clearCart();
                  setAppliedCoupon(null);
                }}
              >
                {t("clear_cart")}
              </button>
            )}
            <button className="icon" aria-label={t("close")} onClick={() => setCartOpen(false)}>✕</button>
          </div>
        </div>

        <div className="drawer-body">
          {doneOrder ? (
            <div className="notice ok form-stack">
              <h3>{t("order_received")}</h3>
              <p>{t("order_number")} <b>{doneOrder.id}</b></p>
              <p>{t("total")}: <b>{doneOrder.total} {currency}</b></p>
              <Link className="btn" to={`/track?id=${encodeURIComponent(doneOrder.id)}`} onClick={() => setCartOpen(false)}>
                {t("nav_track")}
              </Link>
              {buildWhatsappUrl(doneOrder) && (
                <a className="btn ghost" href={buildWhatsappUrl(doneOrder)!} target="_blank" rel="noreferrer">
                  {t("follow_on_whatsapp")}
                </a>
              )}
              <button className="btn ghost" onClick={() => { setDoneOrder(null); setCartOpen(false); }}>
                {t("continue_shopping")}
              </button>
            </div>
          ) : !detailed.length ? (
            <div className="empty">
              <p>{t("cart_empty")}</p>
              <Link className="btn" to="/products" onClick={() => setCartOpen(false)} style={{ display: "inline-block", marginTop: 12 }}>
                {t("browse_products")}
              </Link>
            </div>
          ) : (
            <>
              {freeThreshold > 0 && (
                <div className="subbox" style={{ padding: 12 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <IconTruck size={16} style={{ color: subtotal >= freeThreshold ? "var(--ok)" : "var(--accent)", flexShrink: 0 }} />
                    {subtotal >= freeThreshold ? (
                      <small style={{ color: "var(--ok)", fontWeight: 700 }}>{t("free_shipping_unlocked")}</small>
                    ) : (
                      <small style={{ color: "var(--muted)" }}>
                        {t("free_shipping_remaining", { amount: freeThreshold - subtotal, currency })}
                      </small>
                    )}
                  </div>
                  <div className="ship-progress-track">
                    <div
                      className={`ship-progress-fill${subtotal >= freeThreshold ? " done" : ""}`}
                      style={{ width: `${Math.min(100, Math.round((subtotal / freeThreshold) * 100))}%` }}
                    />
                  </div>
                </div>
              )}

              <ul className="cart-list">
                {detailed.map(({ product, variant, qty }) => (
                  <li key={`${product.id}::${variant || ""}`} className="cart-item">
                    <div className="cart-thumb">
                      {product.images[0] ? <img src={product.images[0]} alt={prodName(product)} /> : <CategoryArtwork category={product.category} size={38} />}
                    </div>
                    <div className="cart-meta">
                      <Link to={`/products/${product.id}`} onClick={() => setCartOpen(false)}>
                        <strong>{prodName(product)}</strong>
                      </Link>
                      {variant && <small className="muted-sm">{t("option_label")} {trText(variant)}</small>}
                      <small>{product.price !== null ? `${product.price} ${currency}` : t("price_on_contact")}</small>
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

              <div className="subbox" style={{ padding: 10 }}>
                <div className="url-add" style={{ minWidth: 0 }}>
                  <input
                    placeholder={t("coupon_placeholder")}
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                  />
                  <button type="button" className="btn ghost" onClick={applyCoupon}>{t("apply")}</button>
                </div>
                {couponMsg && <small style={{ color: appliedCoupon ? "var(--ok)" : "var(--danger)" }}>{couponMsg}</small>}
              </div>

              <div className="cart-summary form-stack" style={{ gap: 6 }}>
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
                  <span>{t("total")}</span>
                  <strong>{total} {currency}{hasUnpriced ? " +" : ""}</strong>
                </div>
                {hasUnpriced && <small style={{ color: "var(--muted)" }}>{t("unpriced_note")}</small>}
              </div>

              <Link className="btn" to="/checkout" onClick={() => setCartOpen(false)} style={{ width: "100%" }}>
                {settings.onlinePaymentEnabled ? t("go_to_checkout") : t("go_to_checkout_plain")}
              </Link>

              <form className="checkout-form" onSubmit={handleCheckout}>
                <h3>{t("quick_order_title")}</h3>
                {err && <p className="notice err">{err}</p>}
                <input placeholder={t("full_name_req")} value={customerName} onChange={(e) => setCustomerName(e.target.value)} required />
                <input placeholder={t("phone_req")} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required />
                <input placeholder={t("city")} value={city} onChange={(e) => setCity(e.target.value)} />
                <input placeholder={t("address_detail")} value={address} onChange={(e) => setAddress(e.target.value)} />
                {settings.paymentMethods.length > 0 && (
                  <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                    {settings.paymentMethods.map((pm) => (
                      <option key={pm} value={pm}>{trText(pm)}</option>
                    ))}
                  </select>
                )}
                <textarea rows={2} placeholder={t("notes")} value={notes} onChange={(e) => setNotes(e.target.value)} />
                <button className="btn ghost" type="submit" disabled={submitting}>
                  {submitting ? t("submitting") : t("confirm_quick_order")}
                </button>
                {preSubmitWa && (
                  <a className="btn ghost" href={preSubmitWa} target="_blank" rel="noreferrer" style={{ textAlign: "center" }}>
                    {t("send_via_whatsapp")}
                  </a>
                )}
              </form>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
