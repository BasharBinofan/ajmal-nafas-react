import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { IconMessage, IconShield } from "../components/Icons";
import { useData } from "../lib/data";
import { useI18n } from "../lib/i18n";

type PageKey = "shipping" | "returns" | "privacy" | "terms";
const PAGE_KEYS: PageKey[] = ["shipping", "returns", "privacy", "terms"];

export default function InfoPage() {
  const { slug } = useParams();
  const { settings } = useData();
  const { t, trText } = useI18n();
  const key = (slug && slug in settings.pages ? slug : "shipping") as PageKey;
  const page = settings.pages[key];
  const title = trText(page.title, page.titleEn);
  const body = trText(page.body, page.bodyEn);

  useEffect(() => {
    document.title = `${title} | ${trText(settings.storeName, settings.storeNameEn)}`;
  }, [title, settings.storeName, settings.storeNameEn, trText]);

  return (
    <div className="wrap" style={{ paddingBlock: "40px 80px" }}>
      <p className="crumb"><Link to="/">{t("home")}</Link> / {title}</p>
      <div className="info-layout">
        <aside className="form-stack">
          <div className="panel form-stack" style={{ padding: 16 }}>
            <h3 style={{ fontSize: "1.05rem" }}>{t("policies_nav")}</h3>
            <nav className="info-side-nav" aria-label={t("policies_nav")}>
              {PAGE_KEYS.map((k) => {
                const p = settings.pages[k];
                const label = trText(p.title, p.titleEn);
                return (
                  <Link key={k} to={`/info/${k}`} className={k === key ? "on" : ""}>
                    {label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="panel form-stack" style={{ padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <IconMessage size={18} style={{ color: "var(--accent)" }} />
              <strong style={{ fontSize: ".96rem" }}>{t("need_help_title")}</strong>
            </div>
            <p className="muted-sm">{t("need_help_desc")}</p>
            <Link className="btn ghost" to="/contact">{t("contact_us")}</Link>
          </div>
        </aside>

        <article className="panel form-stack">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <IconShield size={22} style={{ color: "var(--accent)" }} />
            <h1 style={{ fontSize: "clamp(1.7rem,4vw,2.4rem)" }}>{title}</h1>
          </div>
          <div style={{ borderTop: "1px solid var(--line)", paddingTop: 18 }}>
            <p style={{ color: "var(--muted)", whiteSpace: "pre-line", lineHeight: 2 }}>{body}</p>
          </div>
        </article>
      </div>
    </div>
  );
}
