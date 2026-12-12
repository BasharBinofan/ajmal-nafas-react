import { useState } from "react";
import { Link } from "react-router-dom";
import { extractPuffsInfo, resolveVariantImageIndex } from "../lib/commerce";
import { useData } from "../lib/data";
import { useI18n } from "../lib/i18n";
import { useStore } from "../lib/store";
import { Product } from "../lib/types";
import { CategoryArtwork, IconCart, IconEye, IconHeart, IconZap } from "./Icons";
import QuickViewModal from "./QuickViewModal";

export default function ProductCard({ p, catName }: { p: Product; catName: string }) {
  const { addCart, toggleFav, favs } = useStore();
  const { settings, reviews } = useData();
  const { t, trText, prodName } = useI18n();
  const [quickOpen, setQuickOpen] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<string | undefined>(p.variants?.[0]);
  const [hovered, setHovered] = useState(false);

  const displayName = prodName(p);
  const currency = trText(settings.currency, settings.currencyEn);
  const isFav = favs.includes(p.id);
  const hasDiscount = p.price !== null && p.oldPrice !== null && p.oldPrice > p.price;
  const discountPct = hasDiscount ? Math.round(((p.oldPrice! - p.price!) / p.oldPrice!) * 100) : 0;
  const activeVariant =
    selectedVariant && p.variants?.includes(selectedVariant) ? selectedVariant : p.variants?.[0];

  const linkedImgIdx = resolveVariantImageIndex(p, activeVariant);
  const hasExplicitVariantImg = Boolean(activeVariant && p.specs?.[`__vimg:${activeVariant}`] !== undefined);
  const cardImg = hasExplicitVariantImg
    ? p.images[linkedImgIdx]
    : hovered && p.images.length > 1
      ? p.images[1]
      : p.images[0];

  const puffs = extractPuffsInfo(p);
  const nicotine = p.specs?.["النيكوتين"] || p.specs?.["Nicotine"];

  const prodReviews = reviews.filter((r) => r.product_id === p.id);
  const avgRating = prodReviews.length
    ? (prodReviews.reduce((s, r) => s + r.rating, 0) / prodReviews.length).toFixed(1)
    : null;

  const isLowStock = p.available && p.stock !== null && p.stock > 0 && p.stock <= 5;

  return (
    <>
      <article
        className="card"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        <div className="thumb">
          <Link to={`/products/${p.id}`} aria-label={displayName} style={{ width: "100%", height: "100%", display: "grid", placeItems: "center" }}>
            {!p.available && <span className="tag">{t("unavailable")}</span>}
            {p.available && hasDiscount && <span className="tag">{t("discount_pct", { pct: discountPct })}</span>}
            {p.available && !hasDiscount && p.featured && <span className="tag">{t("featured")}</span>}
            {puffs && (
              <span className="tag tag-puff" style={isLowStock ? { bottom: 42 } : undefined}>
                <IconZap size={12} /> {t("puffs_badge", { k: puffs.shortLabel })}
              </span>
            )}
            {isLowStock && <span className="tag tag-low">{t("remaining_stock", { n: p.stock ?? 0 })}</span>}
            {cardImg ? (
              <img src={cardImg} alt={displayName} loading="lazy" />
            ) : (
              <div className="thumb-art">
                <CategoryArtwork category={p.category} size={90} />
                <small>{catName || t("product_image")}</small>
              </div>
            )}
          </Link>
          <button
            type="button"
            className={`card-fav-float${isFav ? " on" : ""}`}
            aria-label={t("favorites")}
            onClick={() => toggleFav(p.id)}
          >
            <IconHeart size={16} filled={isFav} />
          </button>
          <button
            type="button"
            className="quick-view-btn"
            onClick={() => setQuickOpen(true)}
            aria-label={`${t("quick_view")}: ${displayName}`}
            style={{ display: "inline-flex", alignItems: "center", gap: 5 }}
          >
            <IconEye size={14} />
            <span>{t("quick_view")}</span>
          </button>
        </div>
        <div className="info">
          <div className="card-meta-top">
            <small>{catName}{p.brand ? ` • ${trText(p.brand)}` : ""}</small>
            <div style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
              {nicotine && <span className="nic-pill">{trText(nicotine)}</span>}
              {avgRating && <small className="rating-pill">★ {avgRating}</small>}
            </div>
          </div>
          <h3 style={{ fontSize: "1.06rem" }}>
            <Link to={`/products/${p.id}`}>{displayName}</Link>
          </h3>
          {(p.variants?.length ?? 0) > 0 && (
            <div className="variant-pills">
              {p.variants.slice(0, 4).map((v) => (
                <button
                  key={v}
                  type="button"
                  className={`variant-pill${activeVariant === v ? " on" : ""}`}
                  onClick={() => setSelectedVariant(v)}
                >
                  {trText(v)}
                </button>
              ))}
              {p.variants.length > 4 && (
                <Link to={`/products/${p.id}`} className="variant-pill">
                  {t("more_flavors_count", { n: p.variants.length - 4 })}
                </Link>
              )}
            </div>
          )}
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
          <div className="acts">
            <button
              className="btn add"
              disabled={!p.available}
              style={p.available ? undefined : { opacity: 0.5 }}
              onClick={() => addCart(p.id, 1, activeVariant)}
            >
              <IconCart size={16} />
              <span>{p.available ? t("add_to_cart") : t("unavailable")}</span>
            </button>
          </div>
        </div>
      </article>
      {quickOpen && <QuickViewModal product={p} catName={catName} onClose={() => setQuickOpen(false)} />}
    </>
  );
}
