export type ThemeName = "green" | "amber" | "light";

export type Category = {
  id?: string;
  slug: string;
  name: string;
  nameEn?: string;
  icon?: string;
  image?: string;
  sort_order?: number;
};

export type Brand = {
  id?: string;
  name: string;
};

export type Product = {
  id: string;
  name: string;
  nameEn?: string;
  category: string; // category slug
  brand: string;
  price: number | null;
  oldPrice: number | null;
  stock: number | null;
  variantStock?: Record<string, number | null>;
  variants: string[];
  available: boolean;
  published: boolean;
  featured: boolean;
  description: string;
  descriptionEn?: string;
  specs: Record<string, string>;
  images: string[];
  created_at?: string;
};

export type Review = {
  id: string;
  product_id: string;
  author_name: string;
  rating: number;
  comment: string;
  approved?: boolean;
  created_at: string;
};

export type InfoPageContent = {
  title: string;
  titleEn?: string;
  body: string;
  bodyEn?: string;
};

export type TrustItem = {
  title: string;
  titleEn?: string;
  desc: string;
  descEn?: string;
};

export type FaqItem = {
  q: string;
  qEn?: string;
  a: string;
  aEn?: string;
};

export type CustomColors = {
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
};

export type SiteSettings = {
  storeName: string;
  storeNameEn?: string;
  tagline: string;
  taglineEn?: string;
  logoUrl: string;
  theme: ThemeName;
  visitorThemeSwitch: boolean;
  customColorsEnabled: boolean;
  customColors: CustomColors;
  currency: string;
  currencyEn?: string;
  seoTitle?: string;
  seoDescription?: string;
  seoImage?: string;
  announcementEnabled: boolean;
  announcementText: string;
  announcementTextEn?: string;
  announcementLink: string;
  whatsappFloatEnabled: boolean;
  ageGateEnabled: boolean;
  ageGateTitle: string;
  ageGateTitleEn?: string;
  ageGateText: string;
  ageGateTextEn?: string;
  ageGateWarning: string;
  ageGateWarningEn?: string;
  heroBadge: string;
  heroBadgeEn?: string;
  heroTitle: string;
  heroTitleEn?: string;
  heroSubtitle: string;
  heroSubtitleEn?: string;
  heroCta: string;
  heroCtaEn?: string;
  heroImage: string;
  sectionTitles: {
    categories: string;
    popular: string;
    newest: string;
    faq: string;
  };
  sectionTitlesEn?: {
    categories: string;
    popular: string;
    newest: string;
    faq: string;
  };
  sectionsVisible: {
    hero: boolean;
    categories: boolean;
    popular: boolean;
    newest: boolean;
    trust: boolean;
    about: boolean;
    faq: boolean;
  };
  aboutTitle: string;
  aboutTitleEn?: string;
  aboutText: string;
  aboutTextEn?: string;
  trustItems: TrustItem[];
  faqs: FaqItem[];
  shippingFee: number;
  freeShippingOver: number;
  storeLatitude: number;
  storeLongitude: number;
  vatRate: number;
  notificationApiUrl?: string;
  notificationToken?: string;
  whatsappApiUrl?: string;
  whatsappApiToken?: string;
  whatsappBusinessNumber?: string;
  deliveryWindowCapacity: Record<string, number>;
  unpaidOrderExpireMinutes: number;
  allowGpsLocation: boolean;
  phoneOtpEnabled: boolean;
  loyaltyEnabled: boolean;
  loyaltyPointsPerSar: number;
  slackWebhookUrl?: string;
  sheetsWebhookUrl?: string;
  neighborhoods: Neighborhood[];
  paymentMethods: string[];
  onlinePaymentEnabled: boolean;
  onlinePaymentLabel: string;
  onlinePaymentLabelEn?: string;
  whatsapp: string;
  instagram: string;
  snapchat: string;
  email: string;
  address: string;
  footerCopy: string;
  footerCopyEn?: string;
  pages: {
    shipping: InfoPageContent;
    returns: InfoPageContent;
    privacy: InfoPageContent;
    terms: InfoPageContent;
  };
};

export type Coupon = {
  id: string;
  code: string;
  type: "percent" | "fixed";
  value: number;
  minOrder: number;
  active: boolean;
  expiresAt?: string | null;
  maxUses?: number | null;
  usedCount?: number;
  oncePerPhone?: boolean;
  created_at?: string;
};

export type Neighborhood = {
  id: string;
  name: string;
  nameEn?: string;
  latitude: number;
  longitude: number;
};

export type OrderItem = {
  id: string;
  name: string;
  variant?: string;
  price: number | null;
  qty: number;
};

export type OrderStatus = "new" | "processing" | "completed" | "cancelled";
export type PaymentStatus = "unpaid" | "paid" | "failed" | "refunded";

export type Order = {
  id: string;
  user_id?: string | null;
  customer_name: string;
  phone: string;
  city: string;
  address: string;
  notes: string;
  payment_method?: string;
  payment_status?: PaymentStatus;
  payment_ref?: string;
  neighborhood?: string;
  delivery_distance_km?: number;
  delivery_tier?: "near" | "medium" | "far";
  delivery_window?: string;
  delivery_slot?: string;
  latitude?: number;
  longitude?: number;
  coupon_code?: string;
  shipping_fee?: number;
  discount?: number;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  created_at: string;
};

export type MessageStatus = "new" | "read" | "archived";

export type ContactMessage = {
  id: string;
  name: string;
  phone: string;
  message: string;
  status: MessageStatus;
  created_at: string;
};

export type UserRole = "customer" | "admin" | "content_manager" | "support";

export type UserProfile = {
  id: string;
  email?: string;
  full_name: string | null;
  role: UserRole;
  created_at?: string;
};

export type ActivityLog = {
  id: number | string;
  user_id?: string | null;
  action: string;
  details?: Record<string, any> | null;
  created_at: string;
};
