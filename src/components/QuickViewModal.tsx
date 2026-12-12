import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractPuffsInfo, resolveVariantImageIndex } from "../lib/commerce";
import { useData } from "../lib/data";
import { useI18n } from "../lib/i18n";
import { useStore } from "../lib/store";
import { Product } from "../lib/types";
import { CategoryArtwork, IconCart, IconClose, IconHeart, IconZap } from "./Icons";

export default function QuickViewModal({
  product,
  catName,
  onClose,
}: {
  product: Product;
  catName: string;
  onClose: () => void;
}) {
  const { settings } = useData();
  const { addCart, toggleFav, favs } = useStore();
  const { t, trText, prodName, prodDesc } = useI18n();
  const [variant, setVariant] = useState<string | undefined>(product.variants?.[0]);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const displayName = prodName(product);
  const currency = trText(settings.currency, settings.currencyEn);
  const hasDiscount = product.price !== null && product.oldPrice !== null && product.oldPrice > product.price;
  const isFav = favs.includes(product.id);
  const puffs = extractPuffsInfo(product);
  const activeImg = product.images[resolveVariantImageIndex(product, variant)] ?? product.images[0];

  return (
    <div className="qv-backdrop" role="dialog" aria-modal="true" aria-label={displayName} onClick={onClose}>
      <div className="qv-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="icon qv-close" aria-label={t("close")} onClick={onClose}>
          <IconClose size={18} />
        </button>

        <div className="thumb" style={{ borderRadius: 12, border: "1px solid var(--line)" }}>
          {puffs && (
            <span className="tag tag-puff">
              <IconZap size={12} /> {t("puffs_badge", { k: puffs.shortLabel })}
            </span>
          )}
          {activeImg ? (
            <img src={activeImg} alt={displayName} />
          ) : (
            <div className="thumb-art">
              <CategoryArtwork category={product.category} size={96} />
              <small>{catName || t("product_image")}</small>
            </div>
          )}
        </div>

        <div className="form-stack">
          <div>
            <small className="muted-sm">{catName}{product.brand ? ` • ${trText(product.brand)}` : ""}</small>
            <h2 style={{ fontSize: "1.5rem", marginTop: 4 }}>{displayName}</h2>
          </div>

          <div className="price" style={{ fontSize: "1.3rem", marginTop: 0 }}>
            {product.price !== null ? (
              <>
                <span>{product.price} {currency}</span>
                {hasDiscount && <s>{product.oldPrice} {currency}</s>}
              </>
            ) : (
              t("price_later")
            )}
          </div>

          <p style={{ color: "var(--muted)", fontSize: ".95rem" }}>{prodDesc(product)}</p>

          {(product.variants?.length ?? 0) > 0 && (
            <div>
              <small className="muted-sm" style={{ display: "block", marginBottom: 6 }}>{t("option_label")}</small>
              <div className="tabs" style={{ margin: 0 }}>
                {product.variants.map((v) => (
                  <button
                    key={v}
                    type="button"
                    className={`tab-btn${variant === v ? " on" : ""}`}
                    onClick={() => setVariant(v)}
                  >
                    {trText(v)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="acts" style={{ alignItems: "center" }}>
            <div className="qty-box">
              <button type="button" onClick={() => setQty((n) => Math.max(1, n - 1))}>−</button>
              <span>{qty}</span>
              <button
                type="button"
                onClick={() =>
                  setQty((n) =>
                    product.stock !== null ? Math.min(Math.max(1, product.stock), n + 1) : n + 1
                  )
                }
              >
                +
              </button>
            </div>
            <button
              type="button"
              className="btn add"
              disabled={!product.available}
              onClick={() => {
                addCart(product.id, qty, variant);
                onClose();
              }}
            >
              <IconCart size={16} />
              <span>{product.available ? t("add_to_cart") : t("unavailable")}</span>
            </button>
            <button
              type="button"
              className="btn ghost fav"
              aria-label={t("favorites")}
              onClick={() => toggleFav(product.id)}
              style={isFav ? { color: "var(--accent)", borderColor: "var(--accent)" } : undefined}
            >
              <IconHeart size={17} filled={isFav} />
            </button>
          </div>

          <Link
            to={`/products/${product.id}`}
            onClick={onClose}
            style={{ color: "var(--accent)", fontSize: ".92rem", fontWeight: 700 }}
          >
            {t("full_details")}
          </Link>
        </div>
      </div>
    </div>
  );
}
