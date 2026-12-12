import { useState } from "react";
import { Link } from "react-router-dom";
import ConfirmDialog, { ConfirmState } from "../components/ConfirmDialog";
import { IconCart, IconHeart } from "../components/Icons";
import ProductCard from "../components/ProductCard";
import { useCategories, useProducts } from "../lib/api";
import { useData } from "../lib/data";
import { useI18n } from "../lib/i18n";
import { useStore } from "../lib/store";

export default function Favorites() {
  const { data: products, loading } = useProducts();
  const { data: cats } = useCategories();
  const { settings } = useData();
  const { favs, toggleFav, addCart, setCartOpen, notify } = useStore();
  const { t, trText, catName } = useI18n();
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const favProducts = products.filter((p) => favs.includes(p.id));
  const currency = trText(settings.currency, settings.currencyEn);
  const estTotal = favProducts.reduce((s, p) => s + (p.price ?? 0), 0);

  const getCatLabel = (slug: string) => {
    const found = cats.find((c) => c.slug === slug);
    return found ? catName(found) : "";
  };

  const addAllToCart = () => {
    const availableItems = favProducts.filter((p) => p.available);
    if (!availableItems.length) return;
    for (const p of availableItems) {
      addCart(p.id, 1, p.variants?.[0]);
    }
    setCartOpen(true);
  };

  const clearAllFavs = () => {
    setConfirmState({
      title: t("clear_wishlist"),
      message: t("clear_wishlist_confirm"),
      confirmLabel: t("clear_wishlist"),
      danger: true,
      onConfirm: () => {
        for (const id of [...favs]) {
          toggleFav(id);
        }
        notify(t("wishlist_cleared"));
      },
    });
  };

  return (
    <div className="wrap" style={{ paddingBottom: 72 }}>
      <div className="pagehead">
        <p className="crumb"><Link to="/">{t("home")}</Link> / {t("favorites")}</p>
        <div className="admin-form-head">
          <div>
            <h1>{t("favorites")}</h1>
            <p className="muted-sm">{t("wishlist_subtitle", { n: favProducts.length })}</p>
          </div>
          {favProducts.length > 0 && (
            <div className="table-acts">
              <button
                type="button"
                className="btn"
                onClick={addAllToCart}
                disabled={!favProducts.some((p) => p.available)}
              >
                <IconCart size={16} />
                <span>{t("add_all_to_cart")}</span>
              </button>
              <button type="button" className="btn ghost danger-btn" onClick={clearAllFavs}>
                {t("clear_wishlist")}
              </button>
            </div>
          )}
        </div>
      </div>

      {favProducts.length > 0 && (
        <div className="wishlist-summary panel">
          <div className="wishlist-stat">
            <span>{t("wishlist_count_label")}</span>
            <strong>{favProducts.length}</strong>
          </div>
          <div className="wishlist-stat">
            <span>{t("available")}</span>
            <strong>{favProducts.filter((p) => p.available).length}</strong>
          </div>
          <div className="wishlist-stat">
            <span>{t("wishlist_est_total")}</span>
            <strong>{estTotal} {currency}</strong>
          </div>
        </div>
      )}

      {loading ? (
        <p className="empty">{t("loading_products")}</p>
      ) : !favProducts.length ? (
        <div className="panel empty-showcase">
          <div className="empty-showcase-icon">
            <IconHeart size={32} />
          </div>
          <h2>{t("wishlist_empty_title")}</h2>
          <p className="muted-sm">{t("wishlist_empty_desc")}</p>
          <div className="row" style={{ marginTop: 10 }}>
            <Link className="btn" to="/products">{t("browse_products")}</Link>
            <Link className="btn ghost" to="/products?cat=flavors">{t("explore_flavors")}</Link>
          </div>
        </div>
      ) : (
        <div className="grid">
          {favProducts.map((p) => (
            <ProductCard key={p.id} p={p} catName={getCatLabel(p.category)} />
          ))}
        </div>
      )}

      <ConfirmDialog state={confirmState} onClose={() => setConfirmState(null)} />
    </div>
  );
}
