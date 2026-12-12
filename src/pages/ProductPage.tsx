import { FormEvent, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CategoryArtwork, IconCart, IconClose, IconHeart, IconShare, IconZap } from "../components/Icons";
import ProductCard from "../components/ProductCard";
import { extractPuffsInfo, getVisibleSpecs, resolveVariantImageIndex } from "../lib/commerce";
import { useCategories, useProducts } from "../lib/api";
import { useData } from "../lib/data";
import { useI18n } from "../lib/i18n";
import { useStore } from "../lib/store";

export default function ProductPage() {
  const { id } = useParams();
  const { data: products, loading, error, errorMessage } = useProducts();
  const { data: cats } = useCategories();
  const { settings, reviews, addReview, profile } = useData();
  const { addCart, toggleFav, favs, notify } = useStore();
  const { t, trText, catName, prodName, prodDesc, lang } = useI18n();

  const p = products.find((x) => x.id === id);
  const [activeImg, setActiveImg] = useState(0);
  const [selectedVariant, setSelectedVariant] = useState<string | undefined>(undefined);
  const [qty, setQty] = useState(1);
  const [zoomed, setZoomed] = useState(false);

  const [revName, setRevName] = useState(profile?.full_name || "");
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState("");
  const [revBusy, setRevBusy] = useState(false);
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useEffect(() => {
    const firstVar = p?.variants?.[0];
    setActiveImg(p && firstVar ? resolveVariantImageIndex(p, firstVar) : 0);
    setQty(1);
    setZoomed(false);
    setSelectedVariant(firstVar);
  }, [id, p]);

  useEffect(() => {
    if (!id) return;
    try {
      const prev: string[] = JSON.parse(localStorage.getItem("an_recent_products") || "[]");
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, 6);
      localStorage.setItem("an_recent_products", JSON.stringify(next));
      setRecentIds(next.filter((x) => x !== id));
    } catch {}
  }, [id]);

  useEffect(() => {
    if (!p) return;
    document.title = `${prodName(p)} | ${trText(settings.storeName, settings.storeNameEn)}`;
    const description = prodDesc(p).slice(0, 160);
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "description");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", description);
    let ogTitle = document.querySelector('meta[property="og:title"]');
    if (!ogTitle) {
      ogTitle = document.createElement("meta");
      ogTitle.setAttribute("property", "og:title");
      document.head.appendChild(ogTitle);
    }
    ogTitle.setAttribute("content", prodName(p));
    let ogDescription = document.querySelector('meta[property="og:description"]');
    if (!ogDescription) {
      ogDescription = document.createElement("meta");
      ogDescription.setAttribute("property", "og:description");
      document.head.appendChild(ogDescription);
    }
    ogDescription.setAttribute("content", description);
    if (p.images[0]) {
      let ogImage = document.querySelector('meta[property="og:image"]');
      if (!ogImage) {
        ogImage = document.createElement("meta");
        ogImage.setAttribute("property", "og:image");
        document.head.appendChild(ogImage);
      }
      ogImage.setAttribute("content", p.images[0]);
    }
  }, [p, prodName, prodDesc, settings.storeName, settings.storeNameEn, trText]);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoomed(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [zoomed]);

  const getCatLabel = (slug: string) => {
    const found = cats.find((c) => c.slug === slug);
    return found ? catName(found) : "";
  };

  if (loading) {
    return (
      <div className="wrap">
        <p className="empty" style={{ padding: "80px 0" }}>{t("loading_product")}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="wrap" style={{ padding: "40px 20px" }}>
        <p className="notice err">{errorMessage}</p>
      </div>
    );
  }

  if (!p) {
    return (
      <p className="empty" style={{ padding: "80px 0" }}>
        {t("product_not_found")}{" "}
        <Link to="/products" style={{ color: "var(--accent)" }}>{t("back_to_products")}</Link>
      </p>
    );
  }

  const displayName = prodName(p);
  const currency = trText(settings.currency, settings.currencyEn);
  const prodReviews = reviews.filter((r) => r.product_id === p.id && r.approved !== false);
  const avgRating = prodReviews.length
    ? (prodReviews.reduce((s, r) => s + r.rating, 0) / prodReviews.length).toFixed(1)
    : null;

  const rel = products.filter((x) => x.category === p.category && x.id !== p.id).slice(0, 4);
  const mainImage = p.images[activeImg] ?? p.images[0];
  const hasDiscount = p.price !== null && p.oldPrice !== null && p.oldPrice > p.price;
  const discountPct = hasDiscount ? Math.round(((p.oldPrice! - p.price!) / p.oldPrice!) * 100) : 0;
  const visibleSpecs = getVisibleSpecs(p.specs);
  const puffs = extractPuffsInfo(p);

  const shareProduct = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: displayName, url });
        return;
      } catch {}
    }
    try {
      await navigator.clipboard.writeText(url);
      notify(t("link_copied"));
    } catch {
      notify(t("copy_failed"));
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!revName.trim() || !revComment.trim()) return;
    setRevBusy(true);
    try {
      await addReview({
        product_id: p.id,
        author_name: revName.trim(),
        rating: revRating,
        comment: revComment.trim(),
      });
      setRevComment("");
      notify(t("review_thanks"));
    } catch {
      notify(t("review_error"));
    } finally {
      setRevBusy(false);
    }
  };

  return (
    <div className="wrap">
      <p className="crumb" style={{ paddingTop: 28 }}>
        <Link to="/">{t("home")}</Link> /{" "}
        <Link to={`/products?cat=${p.category}`}>{getCatLabel(p.category) || t("products")}</Link> / {displayName}
      </p>

      <div className="pdp" style={{ paddingTop: 0 }}>
        <div>
          <div
            className="thumb"
            style={mainImage ? { cursor: "zoom-in" } : undefined}
            onClick={() => mainImage && setZoomed(true)}
          >
            {hasDiscount && <span className="tag">{t("discount_pct", { pct: discountPct })}</span>}
            {puffs && (
              <span className="tag tag-puff">
                <IconZap size={12} /> {t("puffs_badge", { k: puffs.shortLabel })}
              </span>
            )}
            {mainImage ? (
              <img src={mainImage} alt={displayName} />
            ) : (
              <div className="thumb-art">
                <CategoryArtwork category={p.category} size={132} />
                <small>{getCatLabel(p.category) || t("product_image")}</small>
              </div>
            )}
          </div>
          {p.images.length > 1 && (
            <div className="pdp-thumbs">
              {p.images.map((url, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={idx === activeImg ? "on" : ""}
                  onClick={() => setActiveImg(idx)}
                  aria-label={`${t("image_word")} ${idx + 1}`}
                >
                  <img src={url} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <h1>{displayName}</h1>
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <small style={{ color: "var(--muted)" }}>{trText(p.brand)}</small>
            {avgRating && (
              <span className="rating-pill">★ {avgRating} ({prodReviews.length})</span>
            )}
          </div>
          <div className="price">
            {p.price !== null ? (
              <>
                <span>{p.price} {currency}</span>
                {hasDiscount && <s>{p.oldPrice} {currency}</s>}
              </>
            ) : (
              t("price_later")
            )}
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span className={`stock${p.available ? "" : " no"}`}>{p.available ? t("available") : t("unavailable")}</span>
            {p.available && p.stock !== null && p.stock > 0 && (
              <small className="muted-sm">{t("remaining_stock_label")}: {p.stock}</small>
            )}
          </div>
          <p style={{ marginTop: 14, whiteSpace: "pre-line" }}>{prodDesc(p)}</p>

          {(p.variants?.length ?? 0) > 0 && (
            <div style={{ marginTop: 16 }}>
              <small className="muted-sm" style={{ display: "block", marginBottom: 8 }}>{t("choose_option")}</small>
              <div className="tabs" style={{ margin: 0 }}>
                {p.variants.map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={`tab-btn${selectedVariant === v ? " on" : ""}`}
                    onClick={() => {
                      setSelectedVariant(v);
                      if (p.specs?.[`__vimg:${v}`] !== undefined) {
                        setActiveImg(resolveVariantImageIndex(p, v));
                      }
                    }}
                  >
                    {trText(v)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {visibleSpecs.length > 0 && (
            <div className="quick-specs-grid">
              {visibleSpecs.slice(0, 4).map(([k, v]) => (
                <div key={k} className="quick-spec-tile">
                  <span>{trText(k)}</span>
                  <strong>{trText(v)}</strong>
                </div>
              ))}
            </div>
          )}

          <table className="specs">
            <tbody>
              {visibleSpecs.map(([k, v]) => (
                <tr key={k}>
                  <td>{trText(k)}</td>
                  <td>{trText(v)}</td>
                </tr>
              ))}
              <tr>
                <td>{t("category_label")}</td>
                <td>{getCatLabel(p.category) || "—"}</td>
              </tr>
            </tbody>
          </table>

          <div className="acts" style={{ alignItems: "center", flexWrap: "wrap" }}>
            <div className="qty-box">
              <button type="button" onClick={() => setQty((n) => Math.max(1, n - 1))}>−</button>
              <span>{qty}</span>
              <button
                type="button"
                onClick={() => setQty((n) => (p.stock !== null ? Math.min(Math.max(1, p.stock), n + 1) : n + 1))}
              >
                +
              </button>
            </div>
            <button
              className="btn add"
              disabled={!p.available}
              style={p.available ? undefined : { opacity: 0.5 }}
              onClick={() => addCart(p.id, qty, selectedVariant)}
            >
              <IconCart size={17} />
              <span>{p.available ? t("add_to_cart") : t("unavailable")}</span>
            </button>
            <button
              className="btn ghost fav"
              aria-label={t("favorites")}
              onClick={() => toggleFav(p.id)}
              style={favs.includes(p.id) ? { color: "var(--accent)", borderColor: "var(--accent)" } : undefined}
            >
              <IconHeart size={18} filled={favs.includes(p.id)} />
            </button>
            <button type="button" className="btn ghost" onClick={shareProduct}>
              <IconShare size={16} />
              <span>{t("share")}</span>
            </button>
          </div>
        </div>
      </div>

      <section style={{ paddingTop: 16 }}>
        <div className="head">
          <h2>{t("reviews_title", { n: prodReviews.length })}</h2>
        </div>
        <div className="two-col">
          <div className="panel form-stack">
            {prodReviews.length > 0 && (
              <div className="rating-breakdown">
                {[5, 4, 3, 2, 1].map((star) => {
                  const cnt = prodReviews.filter((r) => r.rating === star).length;
                  const pct = Math.round((cnt / prodReviews.length) * 100);
                  return (
                    <div key={star} className="rating-bar-row">
                      <span>{star} ★</span>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ width: `${pct}%` }} />
                      </div>
                      <span>{cnt}</span>
                    </div>
                  );
                })}
              </div>
            )}
            {!prodReviews.length ? (
              <p className="muted-sm">{t("no_reviews_yet")}</p>
            ) : (
              prodReviews.map((r) => (
                <div key={r.id} className="subbox">
                  <div className="admin-form-head">
                    <strong>{r.author_name}</strong>
                    <span className="rating-pill">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>
                  </div>
                  <p style={{ color: "var(--muted)" }}>{r.comment}</p>
                  <small className="muted-sm">{new Date(r.created_at).toLocaleDateString(lang === "en" ? "en-US" : "ar-SA")}</small>
                </div>
              ))
            )}
          </div>

          <form className="panel form-stack" onSubmit={handleReviewSubmit} style={{ height: "fit-content" }}>
            <h3>{t("add_review")}</h3>
            <label>
              <span>{t("your_name")}</span>
              <input value={revName} onChange={(e) => setRevName(e.target.value)} required />
            </label>
            <label>
              <span>{t("rating")}</span>
              <select value={revRating} onChange={(e) => setRevRating(Number(e.target.value))}>
                <option value={5}>★★★★★ (5)</option>
                <option value={4}>★★★★☆ (4)</option>
                <option value={3}>★★★☆☆ (3)</option>
                <option value={2}>★★☆☆☆ (2)</option>
                <option value={1}>★☆☆☆☆ (1)</option>
              </select>
            </label>
            <label>
              <span>{t("your_review")}</span>
              <textarea rows={3} value={revComment} onChange={(e) => setRevComment(e.target.value)} required />
            </label>
            <button className="btn" type="submit" disabled={revBusy}>
              {revBusy ? t("submitting") : t("publish_review")}
            </button>
          </form>
        </div>
      </section>

      {zoomed && mainImage && (
        <div className="lightbox" role="dialog" aria-modal="true" onClick={() => setZoomed(false)}>
          <button type="button" className="icon lightbox-close" aria-label={t("close")} onClick={() => setZoomed(false)}>
            <IconClose size={22} />
          </button>
          <img src={mainImage} alt={displayName} onClick={(e) => e.stopPropagation()} />
        </div>
      )}

      {rel.length > 0 && (
        <>
          <div className="head"><h2>{t("similar_products")}</h2></div>
          <div className="grid" style={{ marginBottom: 48 }}>
            {rel.map((x) => <ProductCard key={x.id} p={x} catName={getCatLabel(x.category)} />)}
          </div>
        </>
      )}

      {recentIds.some((rid) => products.some((pr) => pr.id === rid)) && (
        <>
          <div className="head"><h2>{t("recently_viewed")}</h2></div>
          <div className="grid" style={{ marginBottom: 72 }}>
            {recentIds
              .map((rid) => products.find((pr) => pr.id === rid))
              .filter((pr): pr is NonNullable<typeof pr> => Boolean(pr))
              .slice(0, 4)
              .map((x) => <ProductCard key={x.id} p={x} catName={getCatLabel(x.category)} />)}
          </div>
        </>
      )}

      <div className="pdp-sticky-bar">
        <div>
          <strong style={{ display: "block", fontSize: ".92rem" }}>{displayName}</strong>
          <small style={{ color: "var(--accent)", fontWeight: 700 }}>
            {p.price !== null ? `${p.price} ${currency}` : t("price_later")}
          </small>
        </div>
        <button
          type="button"
          className="btn"
          disabled={!p.available}
          style={{ padding: "8px 16px", fontSize: ".88rem" }}
          onClick={() => addCart(p.id, qty, selectedVariant)}
        >
          <IconCart size={16} />
          <span>{p.available ? t("add_to_cart") : t("unavailable")}</span>
        </button>
      </div>
    </div>
  );
}
