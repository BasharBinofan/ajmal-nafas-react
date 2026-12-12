import { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const base = (size = 18): SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
});

export function IconSearch({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

export function IconCart({ size = 19, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <circle cx="9" cy="20" r="1.4" />
      <circle cx="17" cy="20" r="1.4" />
      <path d="M3 4h2l2.2 10.5a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.4-1.1L20.5 7H6" />
    </svg>
  );
}

export function IconHeart({ size = 18, filled = false, ...p }: IconProps & { filled?: boolean }) {
  return (
    <svg {...base(size)} fill={filled ? "currentColor" : "none"} {...p}>
      <path d="M12 20.5s-7-4.6-9.2-8.7A5.3 5.3 0 0 1 12 6.2a5.3 5.3 0 0 1 9.2 5.6c-2.2 4.1-9.2 8.7-9.2 8.7Z" />
    </svg>
  );
}

export function IconUser({ size = 19, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  );
}

export function IconMenu({ size = 20, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

export function IconClose({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export function IconEye({ size = 16, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </svg>
  );
}

export function IconSparkle({ size = 16, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
    </svg>
  );
}

export function IconTruck({ size = 20, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M3 6h11v10H3z" />
      <path d="M14 9h4l3 3v4h-7z" />
      <circle cx="7" cy="18" r="1.8" />
      <circle cx="17.5" cy="18" r="1.8" />
    </svg>
  );
}

export function IconShield({ size = 20, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M12 3 4.5 6v5.5c0 4.9 3.2 8.7 7.5 10 4.3-1.3 7.5-5.1 7.5-10V6L12 3Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function IconTag({ size = 20, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M4 11V4h7l9 9-7 7-9-9Z" />
      <circle cx="8" cy="8" r="1.2" fill="currentColor" />
    </svg>
  );
}

export function IconCard({ size = 20, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M3 10h18M7 15h4" />
    </svg>
  );
}

export function IconShare({ size = 17, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <circle cx="18" cy="5" r="2.3" />
      <circle cx="6" cy="12" r="2.3" />
      <circle cx="18" cy="19" r="2.3" />
      <path d="m8 11 8-4.7M8 13l8 4.7" />
    </svg>
  );
}

export function IconDashboard({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <rect x="3" y="3" width="8" height="8" rx="1.5" />
      <rect x="13" y="3" width="8" height="5" rx="1.5" />
      <rect x="13" y="10" width="8" height="11" rx="1.5" />
      <rect x="3" y="13" width="8" height="8" rx="1.5" />
    </svg>
  );
}

export function IconBox({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M12 3 3.5 7.5v9L12 21l8.5-4.5v-9L12 3Z" />
      <path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" />
    </svg>
  );
}

export function IconLayers({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z" />
      <path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5" />
    </svg>
  );
}

export function IconSettings({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.6 1.6 0 0 0-1.5 1Z" />
    </svg>
  );
}

export function IconInbox({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M4 13V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v8" />
      <path d="M3 13h5l2 3h4l2-3h5v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6Z" />
    </svg>
  );
}

export function IconUsers({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 19a6 6 0 0 1 12 0" />
      <path d="M16 5.5a3 3 0 0 1 0 5.5M17.5 14a5.5 5.5 0 0 1 3.5 5" />
    </svg>
  );
}

export function IconExternal({ size = 16, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M14 4h6v6M10 14 20 4M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5" />
    </svg>
  );
}

export function IconBell({ size = 17, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4s2-1.5 2-6.5Z" />
      <path d="M10 19a2 2 0 0 0 4 0" />
    </svg>
  );
}

export function IconHome({ size = 18, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="m3 10.5 9-7 9 7V20a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 20v-9.5Z" />
      <path d="M9.5 21.5V14h5v7.5" />
    </svg>
  );
}

export function IconDownload({ size = 16, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
}

export function IconMessage({ size = 16, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M4 5h16a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 17H9l-5 4v-4H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 5Z" />
    </svg>
  );
}

export function PaymentBadges({ codLabel = "COD" }: { codLabel?: string }) {
  return (
    <div className="pay-badges" aria-label="Accepted payment methods">
      <span className="pay-pill pay-mada" title="mada">mada</span>
      <span className="pay-pill" title="VISA">VISA</span>
      <span className="pay-pill" title="Mastercard">
        <svg width="20" height="12" viewBox="0 0 24 14" aria-hidden="true">
          <circle cx="9" cy="7" r="5.5" fill="#EB001B" fillOpacity=".88" />
          <circle cx="15" cy="7" r="5.5" fill="#F79E1B" fillOpacity=".88" />
        </svg>
      </span>
      <span className="pay-pill" title="Apple Pay">Apple Pay</span>
      <span className="pay-pill" title={codLabel}>{codLabel}</span>
    </div>
  );
}

export function IconZap({ size = 16, ...p }: IconProps) {
  return (
    <svg {...base(size)} {...p}>
      <path d="M13 2 4.5 13.5H11l-1 8.5 8.5-11.5H12L13 2Z" />
    </svg>
  );
}

/**
 * Luxury dark-emerald & gold category/product placeholder artwork when no photo is uploaded.
 */
export function CategoryArtwork({ category, size = 72 }: { category?: string; size?: number }) {
  const c = (category || "").toLowerCase();
  if (c.includes("e-shisha") || c.includes("vape") || c.includes("pod")) {
    return (
      <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <circle cx="40" cy="40" r="34" stroke="var(--accent)" strokeOpacity=".22" strokeWidth="1" />
        <path d="M35 15h10v7H35z" stroke="var(--accent)" strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="29" y="22" width="22" height="40" rx="6" stroke="var(--accent)" strokeWidth="2" fill="var(--accent)" fillOpacity=".1" />
        <rect x="34" y="31" width="12" height="16" rx="2.5" stroke="var(--accent)" strokeOpacity=".75" strokeWidth="1.5" />
        <path d="M37 39h6M40 53v3" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M40 9c-2 2 2 3.5 0 5.5" stroke="var(--accent)" strokeOpacity=".6" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (c.includes("shisha")) {
    return (
      <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <circle cx="40" cy="40" r="34" stroke="var(--accent)" strokeOpacity=".22" strokeWidth="1" />
        <path d="M32 18h16l-2 6H34l-2-6Z" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
        <path d="M40 24v18M34 31h12" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
        <path d="M40 42c-9 0-14 7-14 14 0 5 4 8 9 8h10c5 0 9-3 9-8 0-7-5-14-14-14Z" stroke="var(--accent)" strokeWidth="2" fill="var(--accent)" fillOpacity=".1" />
        <path d="M44 37c9 0 16 4 16 14 0 6-3 10-7 11" stroke="var(--accent)" strokeOpacity=".65" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }
  if (c.includes("charcoal")) {
    return (
      <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <circle cx="40" cy="40" r="34" stroke="var(--accent)" strokeOpacity=".22" strokeWidth="1" />
        <path d="M26 30 38 24l12 6v14l-12 6-12-6V30Z" stroke="var(--accent)" strokeWidth="2" fill="var(--accent)" fillOpacity=".12" strokeLinejoin="round" />
        <path d="M26 30l12 6 12-6M38 36v14" stroke="var(--accent)" strokeWidth="1.6" />
        <path d="M44 43l10-5 10 5v10l-10 5-10-5V43Z" stroke="var(--accent)" strokeOpacity=".75" strokeWidth="1.8" fill="var(--bg)" strokeLinejoin="round" />
      </svg>
    );
  }
  if (c.includes("flavor")) {
    return (
      <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
        <circle cx="40" cy="40" r="34" stroke="var(--accent)" strokeOpacity=".22" strokeWidth="1" />
        <path d="M40 20c9 8 14 16 14 23a14 14 0 1 1-28 0c0-7 5-15 14-23Z" stroke="var(--accent)" strokeWidth="2" fill="var(--accent)" fillOpacity=".12" />
        <path d="M35 45a5 5 0 0 0 5 5" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" />
        <path d="M54 24l2-5 5-2-5-2-2-5-2 5-5 2 5 2 2 5Z" fill="var(--accent)" fillOpacity=".8" />
      </svg>
    );
  }
  // molasses / default
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <circle cx="40" cy="40" r="34" stroke="var(--accent)" strokeOpacity=".22" strokeWidth="1" />
      <rect x="24" y="28" width="32" height="28" rx="6" stroke="var(--accent)" strokeWidth="2" fill="var(--accent)" fillOpacity=".1" />
      <path d="M28 28v-4a2 2 0 0 1 2-2h20a2 2 0 0 1 2 2v4" stroke="var(--accent)" strokeWidth="2" />
      <path d="M34 42c3-5 9-5 12 0-3 5-9 5-12 0Z" stroke="var(--accent)" strokeWidth="1.8" />
      <path d="M40 14c-3 3 3 5 0 8" stroke="var(--accent)" strokeOpacity=".65" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
