import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import ProductCard from "../components/ProductCard";
import { extractPuffsInfo } from "../lib/commerce";
import { useBrands, useCategories, useProducts } from "../lib/api";
import { useI18n } from "../lib/i18n";
import { useStore } from "../lib/store";

type SortMode = "newest" | "price_asc" | "price_desc";

export default function Products() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const cat = sp.get("cat");
  const initialQ = sp.get("q") ?? "";
  const initialBrand = sp.get("brand") ?? "";
  const fav = sp.get("fav");

  const { data: products, loading, error, errorMessage } = useProducts();
  const { data: cats } = useCategories();
  const { data: brands } = useBrands();
  const { favs } = useStore();
  const { t, trText, catName, prodName, prodDesc } = useI18n();

  const [localQ, setLocalQ] = useState(initialQ);
  const [brandFilter, setBrandFilter] = useState(initialBrand);
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [puffFilter, setPuffFilter] = useState<"" | "up_to_25k" | "40k" | "50k_plus">("");
  const [sort, setSort] = useState<SortMode>("newest");
  const PAGE_SIZE = 12;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [cat, fav, localQ, brandFilter, onlyAvailable, minPrice, maxPrice, puffFilter, sort]);

  useEffect(() => {
    setLocalQ(initialQ);
  }, [initialQ]);

  useEffect(() => {
    setBrandFilter(initialBrand);
  }, [initialBrand]);

  const activeQ = localQ.trim().toLowerCase();
  const getCatLabel = (slug: string) => {
    const found = cats.find((c) => c.slug === slug);
    return found ? catName(found) : "";
  };

  const minP = minPrice.trim() ? Number(minPrice) : null;
  const maxP = maxPrice.trim() ? Number(maxPrice) : null;
  const hasPuffProducts = products.some((p) => (!cat || p.category === cat) && Boolean(extractPuffsInfo(p)));

  const filtered = products
    .filter((p) => {
      if (cat && p.category !== cat) return false;
      if (fav && !favs.includes(p.id)) return false;
      if (brandFilter && p.brand !== brandFilter) return false;
      if (onlyAvailable && !p.available) return false;
      if (minP !== null && !Number.isNaN(minP) && (p.price === null || p.price < minP)) return false;
      if (maxP !== null && !Number.isNaN(maxP) && (p.price === null || p.price > maxP)) return false;
      if (puffFilter) {
        const pf = extractPuffsInfo(p);
        if (!pf) return false;
        if (puffFilter === "up_to_25k" && pf.count > 25000) return false;
        if (puffFilter === "40k" && (pf.count < 35000 || pf.count >= 50000)) return false;
        if (puffFilter === "50k_plus" && pf.count < 50000) return false;
      }
      if (activeQ) {
        const haystack = `${p.name} ${p.nameEn ?? ""} ${p.brand} ${getCatLabel(p.category)} ${p.description} ${p.descriptionEn ?? ""} ${p.variants.join(" ")}`.toLowerCase();
        if (!haystack.includes(activeQ)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (sort === "price_asc") return (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER);
      if (sort === "price_desc") return (b.price ?? -1) - (a.price ?? -1);
      return new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime();
    });

  const hasFilters = Boolean(cat || fav || activeQ || brandFilter || onlyAvailable || minPrice || maxPrice || puffFilter);

  const resetAll = () => {
    setLocalQ("");
    setBrandFilter("");
    setOnlyAvailable(false);
    setMinPrice("");
    setMaxPrice("");
    setPuffFilter("");
    setSort("newest");
    nav("/products");
  };

  const title = fav
    ? t("favorites")
    : activeQ
      ? t("search_results", { q: localQ })
      : cat
        ? getCatLabel(cat) || t("products")
        : t("all_products");

  return (
    <div className="wrap">
      <div className="pagehead">
        <p className="crumb"><Link to="/">{t("home")}</Link> / {t("products")}</p>
        <h1>{title}</h1>
      </div>

      <div className="filters-row">
        <div className="tabs" style={{ margin: 0 }}>
          <Link to="/products" className={!cat && !fav ? "on" : ""}>{t("all")}</Link>
          {cats.map((c) => (
            <Link key={c.slug} to={`/products?cat=${c.slug}`} className={cat === c.slug ? "on" : ""}>
              {catName(c)}
            </Link>
          ))}
        </div>

        <div className="filter-controls">
          <input
            type="search"
            placeholder={t("search_short")}
            aria-label={t("search_label")}
            value={localQ}
            onChange={(e) => setLocalQ(e.target.value)}
            style={{ width: 170 }}
          />
          {brands.length > 0 && (
            <select aria-label={t("all_brands")} value={brandFilter} onChange={(e) => setBrandFilter(e.target.value)}>
              <option value="">{t("all_brands")}</option>
              {brands.map((b) => (
                <option key={b.name} value={b.name}>{trText(b.name)}</option>
              ))}
            </select>
          )}
          <input
            type="number"
            min="0"
            placeholder={t("min_price")}
            aria-label={t("min_price")}
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            style={{ width: 95 }}
          />
          <input
            type="number"
            min="0"
            placeholder={t("max_price")}
            aria-label={t("max_price")}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            style={{ width: 95 }}
          />
          <select aria-label={t("sort_newest")} value={sort} onChange={(e) => setSort(e.target.value as SortMode)}>
            <option value="newest">{t("sort_newest")}</option>
            <option value="price_asc">{t("sort_price_asc")}</option>
            <option value="price_desc">{t("sort_price_desc")}</option>
          </select>
          <label className="check-pill">
            <input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} />
            <span>{t("available_only")}</span>
          </label>
          {hasFilters && (
            <button type="button" className="btn ghost" style={{ padding: "7px 14px" }} onClick={resetAll}>
              {t("clear_filters")}
            </button>
          )}
        </div>
      </div>

      {(cat === "e-shisha" || hasPuffProducts) && (
        <div className="puff-filter-row" aria-label={t("puffs_filter_label")}>
          <small className="muted-sm">{t("puffs_filter_label")}:</small>
          {(
            [
              ["", t("puffs_all")],
              ["up_to_25k", t("puffs_up_to_25k")],
              ["40k", t("puffs_40k")],
              ["50k_plus", t("puffs_50k_plus")],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val || "all"}
              type="button"
              className={`tab-btn${puffFilter === val ? " on" : ""}`}
              style={{ padding: "5px 14px", fontSize: ".82rem" }}
              onClick={() => setPuffFilter(val)}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {hasFilters && (
        <div className="filter-chips">
          {cat && (
            <span className="filter-chip">
              {getCatLabel(cat)}
              <button
                type="button"
                aria-label={t("close")}
                onClick={() => {
                  const next = new URLSearchParams(sp);
                  next.delete("cat");
                  nav(`/products${next.toString() ? `?${next.toString()}` : ""}`);
                }}
              >
                ×
              </button>
            </span>
          )}
          {fav && (
            <span className="filter-chip">
              {t("favorites")}
              <button type="button" aria-label={t("close")} onClick={() => nav("/products")}>×</button>
            </span>
          )}
          {activeQ && (
            <span className="filter-chip">
              “{localQ}”
              <button type="button" aria-label={t("close")} onClick={() => setLocalQ("")}>×</button>
            </span>
          )}
          {brandFilter && (
            <span className="filter-chip">
              {trText(brandFilter)}
              <button type="button" aria-label={t("close")} onClick={() => setBrandFilter("")}>×</button>
            </span>
          )}
          {onlyAvailable && (
            <span className="filter-chip">
              {t("available_only")}
              <button type="button" aria-label={t("close")} onClick={() => setOnlyAvailable(false)}>×</button>
            </span>
          )}
          {(minPrice || maxPrice) && (
            <span className="filter-chip">
              {minPrice || "0"} – {maxPrice || "∞"}
              <button
                type="button"
                aria-label={t("close")}
                onClick={() => {
                  setMinPrice("");
                  setMaxPrice("");
                }}
              >
                ×
              </button>
            </span>
          )}
          {puffFilter && (
            <span className="filter-chip">
              {puffFilter === "50k_plus" ? t("puffs_50k_plus") : puffFilter === "40k" ? t("puffs_40k") : t("puffs_up_to_25k")}
              <button type="button" aria-label={t("close")} onClick={() => setPuffFilter("")}>×</button>
            </span>
          )}
        </div>
      )}

      {error && <p className="notice err">{errorMessage}</p>}

      {!loading && filtered.length > 0 && (
        <p className="muted-sm" style={{ marginBottom: 14 }}>
          {t("showing_count", { shown: Math.min(visibleCount, filtered.length), total: filtered.length })}
        </p>
      )}

      <div className="grid" style={{ marginBottom: 28 }}>
        {loading ? (
          <p className="empty">{t("loading_products")}</p>
        ) : (
          filtered.slice(0, visibleCount).map((p) => {
            void prodName(p);
            void prodDesc(p);
            return <ProductCard key={p.id} p={p} catName={getCatLabel(p.category)} />;
          })
        )}
        {!loading && !filtered.length && <p className="empty">{t("no_matching_products")}</p>}
      </div>

      {!loading && visibleCount < filtered.length && (
        <div className="row" style={{ marginBottom: 60 }}>
          <button
            type="button"
            className="btn ghost"
            onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
          >
            {t("load_more", { n: filtered.length - visibleCount })}
          </button>
        </div>
      )}
    </div>
  );
}
