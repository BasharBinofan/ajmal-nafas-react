import { Link } from "react-router-dom";
import {
  CategoryArtwork,
  IconCard,
  IconShield,
  IconSparkle,
  IconTag,
  IconTruck,
} from "../components/Icons";
import ProductCard from "../components/ProductCard";
import { useBrands, useCategories, useProducts } from "../lib/api";
import { useData } from "../lib/data";
import { useI18n } from "../lib/i18n";

const TRUST_ICONS = [IconTruck, IconShield, IconTag, IconCard];

function SkeletonGrid() {
  return (
    <div className="grid">
      {[1, 2, 3, 4].map((n) => (
        <div key={n} className="card skeleton-card">
          <div className="thumb skeleton" />
          <div className="info">
            <div className="skeleton-line" style={{ width: "45%" }} />
            <div className="skeleton-line" style={{ width: "80%", height: 18 }} />
            <div className="skeleton-line" style={{ width: "35%" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const { data: products, loading, error, errorMessage } = useProducts();
  const { data: cats } = useCategories();
  const { data: brands } = useBrands();
  const { settings } = useData();
  const { t, trText, catName } = useI18n();

  const getCatLabel = (slug: string) => {
    const found = cats.find((c) => c.slug === slug);
    return found ? catName(found) : "";
  };
  const show = (list: typeof products) =>
    list.map((p) => <ProductCard key={p.id} p={p} catName={getCatLabel(p.category)} />);

  const featuredList = products.filter((p) => p.featured);
  const popular = (featuredList.length ? featuredList : products).slice(0, 4);
  const popularIds = new Set(popular.map((p) => p.id));

  const newestSorted = [...products].sort(
    (a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime()
  );
  const newestPool = newestSorted.filter((p) => !popularIds.has(p.id));
  const newest = (newestPool.length >= 4 ? newestPool : newestSorted).slice(0, 4);

  return (
    <>
      {settings.sectionsVisible.hero && (
        <div
          className={`hero${settings.heroImage ? " has-bg" : ""}`}
          style={
            settings.heroImage
              ? {
                  backgroundImage: `linear-gradient(to bottom, rgba(0,0,0,.55), rgba(0,0,0,.8)), url(${settings.heroImage})`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }
              : undefined
          }
        >
          <div className="hero-glow" aria-hidden="true" />
          {!settings.heroImage && (
            <svg className="smoke" viewBox="0 0 300 600" aria-hidden="true">
              <path d="M150 600C90 520 210 470 150 390S210 270 150 200 190 80 150 0" />
              <path d="M190 600C130 520 250 470 190 390S250 270 190 200 230 80 190 0" opacity=".6" />
              <path d="M110 600C50 520 170 470 110 390S170 270 110 200 150 80 110 0" opacity=".35" />
            </svg>
          )}
          <div className="wrap hero-inner">
            {settings.heroBadge && <span className="hero-badge">{trText(settings.heroBadge, settings.heroBadgeEn)}</span>}
            <h1>{trText(settings.heroTitle, settings.heroTitleEn)}</h1>
            <p>{trText(settings.heroSubtitle, settings.heroSubtitleEn)}</p>
            <div className="row" style={{ justifyContent: "flex-start" }}>
              <a className="btn" href="#cats">{trText(settings.heroCta, settings.heroCtaEn)}</a>
              <Link className="btn ghost" to="/products">{t("browse_all_products")}</Link>
            </div>
            <div className="hero-highlights">
              <span><IconSparkle size={16} style={{ color: "var(--accent)" }} /> {t("highlight_authentic")}</span>
              <span><IconTruck size={16} style={{ color: "var(--accent)" }} /> {t("highlight_shipping")}</span>
              <span><IconShield size={16} style={{ color: "var(--accent)" }} /> {t("highlight_payment")}</span>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="wrap" style={{ paddingTop: 24 }}>
          <p className="notice err">{errorMessage}</p>
        </div>
      )}

      {settings.sectionsVisible.categories && (
        <section id="cats">
          <div className="wrap">
            <div className="head"><h2>{trText(settings.sectionTitles.categories, settings.sectionTitlesEn?.categories)}</h2></div>
            <div className="cats">
              {cats.map((c, idx) => {
                const label = catName(c);
                return (
                  <Link
                    key={c.slug}
                    className="cat"
                    data-index={String(idx + 1).padStart(2, "0")}
                    to={`/products?cat=${c.slug}`}
                  >
                    {c.image ? (
                      <img src={c.image} alt={label} className="cat-img" />
                    ) : (
                      <div className="cat-art">
                        <CategoryArtwork category={c.slug} size={42} />
                      </div>
                    )}
                    <div>
                      <h3>{label}</h3>
                      <span className="muted-sm">{t("explore_collection")}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {settings.sectionsVisible.popular && (
        <section style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="head">
              <h2>{trText(settings.sectionTitles.popular, settings.sectionTitlesEn?.popular)}</h2>
              <Link to="/products">{t("see_more")}</Link>
            </div>
            {loading ? <SkeletonGrid /> : <div className="grid">{show(popular)}</div>}
          </div>
        </section>
      )}

      {settings.sectionsVisible.newest && (
        <section style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="head">
              <h2>{trText(settings.sectionTitles.newest, settings.sectionTitlesEn?.newest)}</h2>
              <Link to="/products">{t("see_more")}</Link>
            </div>
            {loading ? <SkeletonGrid /> : <div className="grid">{show(newest)}</div>}
          </div>
        </section>
      )}

      {settings.sectionsVisible.trust && (
        <div className="trust">
          <div className="wrap">
            {settings.trustItems.map((item, idx) => {
              const Icon = TRUST_ICONS[idx % TRUST_ICONS.length];
              return (
                <div key={idx} className="trust-item">
                  <div className="trust-icon">
                    <Icon size={20} />
                  </div>
                  <div>
                    <h3>{trText(item.title, item.titleEn)}</h3>
                    <p>{trText(item.desc, item.descEn)}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {brands.length > 0 && (
        <section style={{ paddingBottom: 0 }}>
          <div className="wrap">
            <div className="head">
              <h2>{t("brands_title")}</h2>
              <Link to="/products">{t("view_all")}</Link>
            </div>
            <div className="brands-strip">
              {brands.map((b) => (
                <Link key={b.name} to={`/products?brand=${encodeURIComponent(b.name)}`} className="brand-chip">
                  {trText(b.name)}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {settings.sectionsVisible.faq && settings.faqs.length > 0 && (
        <section id="faq">
          <div className="wrap">
            <div className="head"><h2>{trText(settings.sectionTitles.faq, settings.sectionTitlesEn?.faq)}</h2></div>
            <div className="faq-list">
              {settings.faqs.map((item, idx) => (
                <details key={idx} className="faq-item">
                  <summary>{trText(item.q, item.qEn)}</summary>
                  <p>{trText(item.a, item.aEn)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      {settings.sectionsVisible.about && (
        <section id="about" style={settings.sectionsVisible.faq ? { paddingTop: 0 } : undefined}>
          <div className="wrap">
            <div className="about-atelier panel">
              <div className="form-stack">
                <span className="hero-badge" style={{ width: "fit-content", marginBottom: 0 }}>{t("about_atelier_kicker")}</span>
                <h2 style={{ fontSize: "clamp(1.6rem, 3vw, 2.2rem)" }}>{trText(settings.aboutTitle, settings.aboutTitleEn)}</h2>
                <p style={{ color: "var(--muted)", whiteSpace: "pre-line", lineHeight: 1.9 }}>{trText(settings.aboutText, settings.aboutTextEn)}</p>
                <div className="row" style={{ justifyContent: "flex-start" }}>
                  <Link className="btn" to="/products?cat=flavors">{t("explore_flavors")}</Link>
                  <Link className="btn ghost" to="/contact">{t("contact_us")}</Link>
                </div>
              </div>
              <div className="about-pillars">
                <div className="subbox">
                  <IconSparkle size={18} style={{ color: "var(--accent)" }} />
                  <strong>{t("about_pillar_1_title")}</strong>
                  <small className="muted-sm">{t("about_pillar_1_desc")}</small>
                </div>
                <div className="subbox">
                  <IconShield size={18} style={{ color: "var(--accent)" }} />
                  <strong>{t("about_pillar_2_title")}</strong>
                  <small className="muted-sm">{t("about_pillar_2_desc")}</small>
                </div>
                <div className="subbox">
                  <IconTruck size={18} style={{ color: "var(--accent)" }} />
                  <strong>{t("about_pillar_3_title")}</strong>
                  <small className="muted-sm">{t("about_pillar_3_desc")}</small>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
