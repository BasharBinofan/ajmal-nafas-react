import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useData } from "../lib/data";
import { useI18n } from "../lib/i18n";
import { useStore } from "../lib/store";
import { ThemeName } from "../lib/types";
import CartDrawer from "./CartDrawer";
import {
  CategoryArtwork,
  IconCart,
  IconClose,
  IconHeart,
  IconHome,
  IconLayers,
  IconMenu,
  IconSearch,
  IconShield,
  IconTruck,
  IconUser,
  PaymentBadges,
} from "./Icons";

export default function Layout() {
  const { cartCount, favs, setCartOpen, toast } = useStore();
  const { settings, products, categories, activeTheme, setVisitorTheme } = useData();
  const { t, trText, toggleLang, lang, prodName, catName } = useI18n();
  const nav = useNavigate();
  const loc = useLocation();
  const [open, setOpen] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [searchFocus, setSearchFocus] = useState(false);
  const searchBoxRef = useRef<HTMLFormElement>(null);
  const [showTop, setShowTop] = useState(false);
  const [adult, setAdult] = useState(() => {
    try { return localStorage.getItem("age18") === "1"; } catch { return false; }
  });

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 420);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const store = trText(settings.storeName, settings.storeNameEn);
    const path = loc.pathname;
    if (path.startsWith("/products/") || path.startsWith("/info/")) return;
    let section = lang === "en" ? "Molasses & Shisha" : "معسل وشيشة";
    if (path === "/products") section = t("nav_products");
    else if (path === "/favorites") section = t("favorites");
    else if (path === "/checkout") section = t("checkout_title");
    else if (path === "/track") section = t("nav_track");
    else if (path === "/contact") section = t("nav_contact");
    else if (path === "/account") section = t("account");
    else if (path.startsWith("/payment/")) section = t("checkout_title");
    document.title = path === "/" && settings.seoTitle?.trim()
      ? settings.seoTitle.trim()
      : `${store} | ${section}`;
  }, [loc.pathname, lang, settings.storeName, settings.storeNameEn, t, trText]);

  useEffect(() => {
    if (loc.pathname.startsWith("/products/")) return;
    const ensureMeta = (selector: string, attribute: "name" | "property", key: string) => {
      let element = document.querySelector<HTMLMetaElement>(selector);
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attribute, key);
        document.head.appendChild(element);
      }
      return element;
    };
    const description = settings.seoDescription?.trim();
    if (description) {
      ensureMeta('meta[name="description"]', "name", "description").content = description;
      ensureMeta('meta[property="og:description"]', "property", "og:description").content = description;
      ensureMeta('meta[name="twitter:description"]', "name", "twitter:description").content = description;
    }
    if (settings.seoImage?.trim()) {
      ensureMeta('meta[property="og:image"]', "property", "og:image").content = settings.seoImage.trim();
      ensureMeta('meta[name="twitter:image"]', "name", "twitter:image").content = settings.seoImage.trim();
    }
  }, [loc.pathname, settings.seoDescription, settings.seoImage]);

  useEffect(() => {
    setOpen(false);
    setSearchFocus(false);
    if (loc.hash) {
      const targetId = loc.hash.slice(1);
      const tryScroll = () => {
        const el = document.getElementById(targetId);
        if (el) el.scrollIntoView({ behavior: "smooth" });
      };
      tryScroll();
      const timer = setTimeout(tryScroll, 80);
      return () => clearTimeout(timer);
    } else {
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [loc.pathname, loc.hash]);

  useEffect(() => {
    if (!open && !searchFocus) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        setSearchFocus(false);
      }
    };
    const onDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocus(false);
      }
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDocClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDocClick);
    };
  }, [open, searchFocus]);

  const confirmAge = () => {
    setAdult(true);
    try { localStorage.setItem("age18", "1"); } catch {}
  };

  const search = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formQ = String(new FormData(e.currentTarget).get("q") || searchQ).trim();
    setOpen(false);
    setSearchFocus(false);
    nav(formQ ? `/products?q=${encodeURIComponent(formQ)}` : "/products");
  };

  const needle = searchQ.trim().toLowerCase();
  const publishedProducts = products.filter((p) => p.published);
  const liveMatches = needle
    ? publishedProducts.filter((p) => {
        const catObj = categories.find((c) => c.slug === p.category);
        const hay = `${p.name} ${p.nameEn ?? ""} ${p.brand} ${catObj ? catName(catObj) : ""} ${p.description} ${p.descriptionEn ?? ""}`.toLowerCase();
        return hay.includes(needle);
      })
    : [];
  const currency = trText(settings.currency, settings.currencyEn);

  const showGate = settings.ageGateEnabled && !adult;
  const waNum = settings.whatsapp.replace(/[^0-9]/g, "");
  const themeOptions: { key: ThemeName; label: string }[] = [
    { key: "green", label: t("theme_green") },
    { key: "amber", label: t("theme_amber") },
    { key: "light", label: t("theme_light") },
  ];

  return (
    <>
      {showGate && (
        <div id="gate" role="dialog" aria-modal="true" aria-labelledby="gt">
          <div className="gate-box">
            <div className="gate-crest">
              <IconShield size={28} />
            </div>
            <span className="hero-badge" style={{ marginBottom: 10 }}>18+</span>
            <h2 id="gt">{trText(settings.ageGateTitle, settings.ageGateTitleEn)}</h2>
            <p>{trText(settings.ageGateText, settings.ageGateTextEn)}</p>
            <div className="row">
              <button className="btn" onClick={confirmAge}>{t("yes_18")}</button>
              <a className="btn ghost" href="https://www.google.com">{t("no")}</a>
            </div>
            <p className="warn">{trText(settings.ageGateWarning, settings.ageGateWarningEn)}</p>
          </div>
        </div>
      )}

      {settings.announcementEnabled && settings.announcementText && (
        <div className="announce">
          <div className="wrap">
            {settings.announcementLink ? (
              <Link to={settings.announcementLink}>{trText(settings.announcementText, settings.announcementTextEn)}</Link>
            ) : (
              <span>{trText(settings.announcementText, settings.announcementTextEn)}</span>
            )}
          </div>
        </div>
      )}

      <header>
        <div className="wrap bar">
          <button
            className="icon"
            id="menuBtn"
            aria-label={t("menu")}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <IconClose /> : <IconMenu />}
          </button>
          <Link to="/" className="brand">
            {settings.logoUrl ? (
              <img src={settings.logoUrl} alt={trText(settings.storeName, settings.storeNameEn)} className="brand-logo" />
            ) : (
              trText(settings.storeName, settings.storeNameEn)
            )}
          </Link>
          <nav className={open ? "open" : ""}>
            <form className="search-mobile" role="search" onSubmit={search}>
              <div className="search-input-wrap">
                <IconSearch size={16} />
                <input
                  type="search"
                  name="q"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder={t("search_short")}
                  aria-label={t("search_label")}
                />
              </div>
            </form>
            <Link to="/#cats" onClick={() => setOpen(false)}>{t("nav_categories")}</Link>
            <NavLink to="/products" onClick={() => setOpen(false)}>{t("nav_products")}</NavLink>
            <NavLink to="/track" onClick={() => setOpen(false)}>{t("nav_track")}</NavLink>
            <NavLink to="/contact" onClick={() => setOpen(false)}>{t("nav_contact")}</NavLink>
          </nav>
          <form className="search" role="search" onSubmit={search} ref={searchBoxRef}>
            <div className="search-input-wrap">
              <IconSearch size={16} />
              <input
                type="search"
                name="q"
                value={searchQ}
                onFocus={() => setSearchFocus(true)}
                onChange={(e) => {
                  setSearchQ(e.target.value);
                  setSearchFocus(true);
                }}
                placeholder={t("search_placeholder")}
                aria-label={t("search_label")}
                autoComplete="off"
              />
            </div>
            {searchFocus && needle.length > 0 && (
              <div className="search-dropdown" role="listbox" aria-label={t("search_label")}>
                {liveMatches.length === 0 ? (
                  <div className="search-hit" style={{ color: "var(--muted)", justifyContent: "center" }}>
                    {t("no_matching_products")}
                  </div>
                ) : (
                  <>
                    {liveMatches.slice(0, 5).map((item) => (
                      <Link
                        key={item.id}
                        to={`/products/${item.id}`}
                        className="search-hit"
                        onClick={() => {
                          setSearchFocus(false);
                          setSearchQ("");
                        }}
                      >
                        <div className="search-hit-thumb">
                          {item.images[0] ? (
                            <img src={item.images[0]} alt={prodName(item)} />
                          ) : (
                            <CategoryArtwork category={item.category} size={30} />
                          )}
                        </div>
                        <div className="search-hit-meta">
                          <strong>{prodName(item)}</strong>
                          <small>
                            {item.brand ? `${trText(item.brand)} · ` : ""}
                            {item.price !== null ? `${item.price} ${currency}` : t("price_later")}
                          </small>
                        </div>
                      </Link>
                    ))}
                    <Link
                      to={`/products?q=${encodeURIComponent(searchQ.trim())}`}
                      className="search-all-link"
                      onClick={() => setSearchFocus(false)}
                    >
                      {t("view_all_results", { n: liveMatches.length })}
                    </Link>
                  </>
                )}
              </div>
            )}
          </form>
          <div className="icons">
            <button
              type="button"
              className="icon lang-btn"
              onClick={toggleLang}
              aria-label={t("lang_switch_label")}
              title={t("lang_switch_label")}
            >
              {t("lang_switch")}
            </button>
            <Link className="icon" to="/account" aria-label={t("account")} title={t("account")}>
              <IconUser size={19} />
            </Link>
            <Link className="icon" to="/favorites" aria-label={t("favorites")} title={t("favorites")}>
              <IconHeart size={19} filled={favs.length > 0} />
              <span className="count">{favs.length}</span>
            </Link>
            <button
              type="button"
              className="icon"
              aria-label={t("cart")}
              title={t("cart")}
              onClick={() => { setOpen(false); setCartOpen(true); }}
            >
              <IconCart size={19} />
              <span className="count">{cartCount}</span>
            </button>
          </div>
        </div>
      </header>

      <main>
        <Outlet />
      </main>

      <CartDrawer />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {settings.whatsappFloatEnabled && waNum && (
        <a
          className="wa-float"
          href={`https://wa.me/${waNum}`}
          target="_blank"
          rel="noreferrer"
          aria-label={t("whatsapp")}
          title={t("whatsapp")}
        >
          {t("whatsapp")}
        </a>
      )}

      {showTop && (
        <button
          type="button"
          className="top-btn"
          aria-label={t("back_to_top")}
          title={t("back_to_top")}
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        >
          ↑
        </button>
      )}

      <nav className="mobile-bottom-nav" aria-label={t("menu")}>
        <Link to="/" className={loc.pathname === "/" ? "on" : ""}>
          <IconHome size={18} />
          <span>{t("mobile_home")}</span>
        </Link>
        <Link to="/products" className={loc.pathname === "/products" ? "on" : ""}>
          <IconLayers size={18} />
          <span>{t("mobile_products")}</span>
        </Link>
        <Link to="/track" className={loc.pathname === "/track" ? "on" : ""}>
          <IconTruck size={18} />
          <span>{t("mobile_track")}</span>
        </Link>
        <button type="button" onClick={() => setCartOpen(true)}>
          <IconCart size={18} />
          <span>{t("mobile_cart", { n: cartCount })}</span>
        </button>
        <Link to="/account" className={loc.pathname === "/account" ? "on" : ""}>
          <IconUser size={18} />
          <span>{t("mobile_account")}</span>
        </Link>
      </nav>

      <footer id="contact">
        <div className="wrap">
          <div className="cols">
            <div>
              <Link to="/" className="brand">{trText(settings.storeName, settings.storeNameEn)}</Link>
              <p style={{ color: "var(--muted)", marginTop: 8, maxWidth: "30ch" }}>{trText(settings.tagline, settings.taglineEn)}</p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 14 }}>
                {settings.visitorThemeSwitch && (
                  <div className="theme-inline">
                    {themeOptions.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        aria-pressed={activeTheme === opt.key}
                        onClick={() => setVisitorTheme(opt.key)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
                <button type="button" className="btn ghost" style={{ padding: "4px 10px", fontSize: ".82rem" }} onClick={toggleLang}>
                  {t("lang_switch")}
                </button>
              </div>
            </div>
            <div>
              <h3>{t("store")}</h3>
              <ul>
                <li><Link to="/#cats">{t("nav_categories")}</Link></li>
                <li><Link to="/products">{t("all_products")}</Link></li>
                <li><Link to="/track">{t("nav_track")}</Link></li>
                <li><Link to="/contact">{t("contact_us")}</Link></li>
              </ul>
            </div>
            <div>
              <h3>{t("info")}</h3>
              <ul>
                <li><Link to="/info/shipping">{trText(settings.pages.shipping.title, settings.pages.shipping.titleEn)}</Link></li>
                <li><Link to="/info/returns">{trText(settings.pages.returns.title, settings.pages.returns.titleEn)}</Link></li>
                <li><Link to="/info/privacy">{trText(settings.pages.privacy.title, settings.pages.privacy.titleEn)}</Link></li>
                <li><Link to="/info/terms">{trText(settings.pages.terms.title, settings.pages.terms.titleEn)}</Link></li>
              </ul>
            </div>
            <div>
              <h3>{t("contact_us")}</h3>
              <ul>
                <li>{t("whatsapp")}: {settings.whatsapp || t("added_later")}</li>
                <li>{t("instagram")}: {settings.instagram || t("added_later")}</li>
                <li>{t("snapchat")}: {settings.snapchat || t("added_later")}</li>
                {settings.email && <li>{t("email")}: {settings.email}</li>}
                {settings.address && <li>{t("address")}: {settings.address}</li>}
              </ul>
            </div>
          </div>
          <div className="copy">
            <span>© {trText(settings.storeName, settings.storeNameEn)}. {t("rights_reserved")}</span>
            <PaymentBadges codLabel={lang === "en" ? "COD" : "عند الاستلام"} />
            <span>{trText(settings.footerCopy, settings.footerCopyEn)}</span>
          </div>
        </div>
      </footer>
    </>
  );
}
