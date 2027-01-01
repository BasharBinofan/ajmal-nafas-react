import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";
import { applyStockDelta, calculateOrderTotals, calculateRiyadhDelivery, validateCoupon, validateOrderStock } from "./commerce";
import { useI18n } from "./i18n";
import { supabase } from "./supabase";
import {
  DEFAULT_BRANDS,
  DEFAULT_CATEGORIES,
  DEFAULT_COUPONS,
  DEFAULT_PRODUCTS,
  DEFAULT_REVIEWS,
  DEFAULT_SETTINGS,
} from "./defaults";
import {
  ActivityLog,
  Brand,
  Category,
  ContactMessage,
  Coupon,
  MessageStatus,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  Review,
  SiteSettings,
  ThemeName,
  UserProfile,
  UserRole,
} from "./types";

const LS_KEYS = {
  products: "an_cms_products",
  categories: "an_cms_categories",
  brands: "an_cms_brands",
  coupons: "an_cms_coupons",
  reviews: "an_cms_reviews",
  settings: "an_cms_settings",
  orders: "an_cms_orders",
  messages: "an_cms_messages",
  logs: "an_cms_logs",
  visitorTheme: "an_visitor_theme",
};

function readLS<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err: any) {
    if (err?.name === "QuotaExceededError" || err?.code === 22) {
      throw new Error("مساحة التخزين المحلية في المتصفح ممتلئة (غالبًا بسبب حجم الصور). احذف بعض الصور أو اربط Supabase.");
    }
    throw err;
  }
}

const DEFAULT_PROD_EN_BY_ID = new Map(DEFAULT_PRODUCTS.map((p) => [p.id, { nameEn: p.nameEn, descriptionEn: p.descriptionEn }]));

function normalizeProduct(raw: any): Product {
  const id = String(raw?.id ?? Date.now());
  const defEn = DEFAULT_PROD_EN_BY_ID.get(id);
  return {
    id,
    name: String(raw?.name ?? ""),
    nameEn: raw?.nameEn ? String(raw.nameEn) : defEn?.nameEn,
    category: String(raw?.category ?? ""),
    brand: String(raw?.brand ?? ""),
    price: raw?.price !== null && raw?.price !== undefined && raw?.price !== "" ? Number(raw.price) : null,
    oldPrice: raw?.oldPrice !== null && raw?.oldPrice !== undefined && raw?.oldPrice !== "" ? Number(raw.oldPrice) : null,
    stock: raw?.stock !== null && raw?.stock !== undefined && raw?.stock !== "" ? Number(raw.stock) : null,
    variants: Array.isArray(raw?.variants) ? raw.variants.map(String) : [],
    variantStock: raw?.variantStock && typeof raw.variantStock === "object" ? raw.variantStock : {},
    available: raw?.available !== undefined ? Boolean(raw.available) : true,
    published: raw?.published !== undefined ? Boolean(raw.published) : true,
    featured: Boolean(raw?.featured),
    description: String(raw?.description ?? ""),
    descriptionEn: raw?.descriptionEn ? String(raw.descriptionEn) : defEn?.descriptionEn,
    specs: raw?.specs && typeof raw.specs === "object" && !Array.isArray(raw.specs) ? raw.specs : {},
    images: Array.isArray(raw?.images) ? raw.images.map(String) : [],
    created_at: raw?.created_at,
  };
}

function normalizeProducts(list: unknown): Product[] {
  return Array.isArray(list) ? list.map(normalizeProduct) : DEFAULT_PRODUCTS;
}

function loadInitialLocalCategories(): Category[] {
  const saved = readLS<Category[]>(LS_KEYS.categories, DEFAULT_CATEGORIES);
  let next = saved;
  try {
    if (!localStorage.getItem("an_cat_flavors_v1")) {
      localStorage.setItem("an_cat_flavors_v1", "1");
      if (!next.some((c) => c.slug === "flavors")) {
        const flavorCat = DEFAULT_CATEGORIES.find((c) => c.slug === "flavors");
        if (flavorCat) {
          next = [...next, flavorCat].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
          writeLS(LS_KEYS.categories, next);
        }
      }
    }
    if (!localStorage.getItem("an_cat_eshisha_v1")) {
      localStorage.setItem("an_cat_eshisha_v1", "1");
      if (!next.some((c) => c.slug === "e-shisha")) {
        const eShishaCat = DEFAULT_CATEGORIES.find((c) => c.slug === "e-shisha");
        if (eShishaCat) {
          next = [...next, eShishaCat].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
          writeLS(LS_KEYS.categories, next);
        }
      }
    }
  } catch {}
  return next;
}

function loadInitialLocalProducts(): Product[] {
  const saved = normalizeProducts(readLS(LS_KEYS.products, DEFAULT_PRODUCTS));
  let next = saved;
  try {
    if (!localStorage.getItem("an_prod_flavors_v1")) {
      localStorage.setItem("an_prod_flavors_v1", "1");
      const missingFlavors = DEFAULT_PRODUCTS.filter(
        (dp) => dp.category === "flavors" && !next.some((p) => p.id === dp.id)
      );
      if (missingFlavors.length) {
        next = [...next, ...missingFlavors];
        writeLS(LS_KEYS.products, next);
      }
    }
    if (!localStorage.getItem("an_prod_eshisha_v1")) {
      localStorage.setItem("an_prod_eshisha_v1", "1");
      const missingEshisha = DEFAULT_PRODUCTS.filter(
        (dp) => dp.category === "e-shisha" && !next.some((p) => p.id === dp.id)
      );
      if (missingEshisha.length) {
        next = [...next, ...missingEshisha];
        writeLS(LS_KEYS.products, next);
      }
    }
  } catch {}
  return next;
}

function mergeSettings(raw?: Partial<SiteSettings> | null): SiteSettings {
  if (!raw) return DEFAULT_SETTINGS;
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    customColors: { ...DEFAULT_SETTINGS.customColors, ...(raw.customColors ?? {}) },
    sectionTitles: { ...DEFAULT_SETTINGS.sectionTitles, ...(raw.sectionTitles ?? {}) },
    sectionTitlesEn: {
      ...(DEFAULT_SETTINGS.sectionTitlesEn ?? { categories: "", popular: "", newest: "", faq: "" }),
      ...(raw.sectionTitlesEn ?? {}),
    },
    sectionsVisible: { ...DEFAULT_SETTINGS.sectionsVisible, ...(raw.sectionsVisible ?? {}) },
    trustItems:
      Array.isArray(raw.trustItems) && raw.trustItems.length
        ? raw.trustItems.map((it, idx) => ({
            ...DEFAULT_SETTINGS.trustItems[idx],
            ...it,
          }))
        : DEFAULT_SETTINGS.trustItems,
    faqs:
      Array.isArray(raw.faqs)
        ? raw.faqs.map((faq, idx) => ({
            ...(DEFAULT_SETTINGS.faqs[idx] ?? {}),
            ...faq,
          }))
        : DEFAULT_SETTINGS.faqs,
    paymentMethods:
      Array.isArray(raw.paymentMethods) && raw.paymentMethods.length
        ? raw.paymentMethods
        : DEFAULT_SETTINGS.paymentMethods,
    neighborhoods:
      Array.isArray(raw.neighborhoods) && raw.neighborhoods.length
        ? raw.neighborhoods
        : DEFAULT_SETTINGS.neighborhoods,
    deliveryWindowCapacity: {
      ...DEFAULT_SETTINGS.deliveryWindowCapacity,
      ...(raw.deliveryWindowCapacity ?? {}),
    },
    pages: {
      shipping: { ...DEFAULT_SETTINGS.pages.shipping, ...(raw.pages?.shipping ?? {}) },
      returns: { ...DEFAULT_SETTINGS.pages.returns, ...(raw.pages?.returns ?? {}) },
      privacy: { ...DEFAULT_SETTINGS.pages.privacy, ...(raw.pages?.privacy ?? {}) },
      terms: { ...DEFAULT_SETTINGS.pages.terms, ...(raw.pages?.terms ?? {}) },
    },
  };
}

export type BackupPayload = {
  version: number;
  exportedAt: string;
  products: Product[];
  categories: Category[];
  brands: Brand[];
  coupons: Coupon[];
  reviews?: Review[];
  settings: SiteSettings;
};

export type DataContextType = {
  isSupabase: boolean;
  paymentProvider: string;
  moyasarKey: string;
  loading: boolean;
  error: string | null;
  products: Product[];
  categories: Category[];
  brands: Brand[];
  coupons: Coupon[];
  reviews: Review[];
  settings: SiteSettings;
  activeTheme: ThemeName;
  setVisitorTheme: (theme: ThemeName) => void;
  orders: Order[];
  myOrders: Order[];
  messages: ContactMessage[];
  profiles: UserProfile[];
  logs: ActivityLog[];
  profile: UserProfile | null;
  isStaff: boolean;
  isAdmin: boolean;
  reload: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateOwnProfileName: (fullName: string) => Promise<void>;
  changeOwnPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  loadMyOrders: () => Promise<void>;
  saveProduct: (product: Omit<Product, "id"> & { id?: string }) => Promise<void>;
  quickPatchProduct: (id: string, patch: Partial<Pick<Product, "published" | "available" | "featured">>) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
  saveCategory: (cat: Category) => Promise<void>;
  deleteCategory: (slug: string) => Promise<void>;
  saveBrand: (brand: Brand) => Promise<void>;
  deleteBrand: (name: string) => Promise<void>;
  saveCoupon: (coupon: Omit<Coupon, "id"> & { id?: string }) => Promise<void>;
  deleteCoupon: (id: string) => Promise<void>;
  addReview: (review: { product_id: string; author_name: string; rating: number; comment: string }) => Promise<void>;
  approveReview: (id: string, approved: boolean) => Promise<void>;
  deleteReview: (id: string) => Promise<void>;
  saveSettings: (next: SiteSettings) => Promise<void>;
  submitOrder: (order: Omit<Order, "id" | "status" | "created_at">) => Promise<Order>;
  createOnlinePayment: (orderId: string, provider: string, callbackUrl: string) => Promise<{ url?: string }>;
  verifyOnlinePayment: (orderId: string, paymentId: string, provider: string) => Promise<{ paid: boolean }>;
  trackOrder: (orderId: string, phoneLast4: string) => Promise<Order | null>;
  updateOrderStatus: (id: string, status: OrderStatus, paymentStatus?: PaymentStatus) => Promise<void>;
  deleteOrder: (id: string) => Promise<void>;
  submitMessage: (msg: { name: string; phone: string; message: string }) => Promise<void>;
  updateMessageStatus: (id: string, status: MessageStatus) => Promise<void>;
  deleteMessage: (id: string) => Promise<void>;
  loadAdminInbox: () => Promise<void>;
  loadUsersAndLogs: () => Promise<void>;
  updateUserRole: (userId: string, role: UserRole) => Promise<void>;
  addEmployee: (email: string, fullName: string, role: Exclude<UserRole, "customer">, password: string) => Promise<void>;
  setEmployeePassword: (userId: string, password: string) => Promise<void>;
  exportBackup: () => BackupPayload;
  importBackup: (payload: BackupPayload) => Promise<void>;
  resetDemoData: () => void;
};

const DataCtx = createContext<DataContextType>(null!);
export const useData = () => useContext(DataCtx);

export function DataProvider({ children }: { children: ReactNode }) {
  const { lang, t, trText, prodName } = useI18n();
  const isSupabase = Boolean(supabase);
  const rawPaymentProvider = (import.meta.env.VITE_PAYMENT_PROVIDER as string | undefined) || "moyasar";
  const paymentProvider =
    rawPaymentProvider.includes(",")
      ? "both"
      : rawPaymentProvider.trim();
  const moyasarKey = (import.meta.env.VITE_MOYASAR_PUBLISHABLE_KEY as string | undefined) || "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [products, setProducts] = useState<Product[]>(() => (isSupabase ? [] : loadInitialLocalProducts()));
  const [categories, setCategories] = useState<Category[]>(() => (isSupabase ? [] : loadInitialLocalCategories()));
  const [brands, setBrands] = useState<Brand[]>(() => (isSupabase ? [] : readLS(LS_KEYS.brands, DEFAULT_BRANDS)));
  const [coupons, setCoupons] = useState<Coupon[]>(() => (isSupabase ? [] : readLS(LS_KEYS.coupons, DEFAULT_COUPONS)));
  const [reviews, setReviews] = useState<Review[]>(() => (isSupabase ? [] : readLS(LS_KEYS.reviews, DEFAULT_REVIEWS)));
  const [settings, setSettings] = useState<SiteSettings>(() => mergeSettings(isSupabase ? null : readLS(LS_KEYS.settings, DEFAULT_SETTINGS)));
  const [visitorThemeOverride, setVisitorThemeOverride] = useState<ThemeName | null>(() => {
    try {
      const t = localStorage.getItem(LS_KEYS.visitorTheme);
      return t === "green" || t === "amber" || t === "light" ? t : null;
    } catch {
      return null;
    }
  });
  const [orders, setOrders] = useState<Order[]>(() => (isSupabase ? [] : readLS(LS_KEYS.orders, [])));
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>(() => (isSupabase ? [] : readLS(LS_KEYS.messages, [])));
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>(() => (isSupabase ? [] : readLS(LS_KEYS.logs, [])));
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const isStaff = !isSupabase || Boolean(profile && ["admin", "content_manager", "support"].includes(profile.role));
  const isAdmin = !isSupabase || profile?.role === "admin";
  const activeTheme: ThemeName =
    settings.visitorThemeSwitch && visitorThemeOverride ? visitorThemeOverride : settings.theme || "green";

  const setVisitorTheme = (theme: ThemeName) => {
    setVisitorThemeOverride(theme);
    try { localStorage.setItem(LS_KEYS.visitorTheme, theme); } catch {}
  };

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-theme", activeTheme);
    const vars = ["--bg", "--surface", "--ink", "--muted", "--accent"] as const;
    if (settings.customColorsEnabled && !visitorThemeOverride) {
      root.style.setProperty("--bg", settings.customColors.bg);
      root.style.setProperty("--surface", settings.customColors.surface);
      root.style.setProperty("--ink", settings.customColors.ink);
      root.style.setProperty("--muted", settings.customColors.muted);
      root.style.setProperty("--accent", settings.customColors.accent);
    } else {
      vars.forEach((v) => root.style.removeProperty(v));
    }
  }, [activeTheme, settings.customColorsEnabled, settings.customColors, visitorThemeOverride]);

  const recordLog = useCallback(async (action: string, details?: Record<string, any>) => {
    if (!supabase) {
      const entry: ActivityLog = {
        id: Date.now(),
        action,
        details: details ?? null,
        created_at: new Date().toISOString(),
      };
      setLogs((prev) => {
        const next = [entry, ...prev].slice(0, 100);
        try { localStorage.setItem(LS_KEYS.logs, JSON.stringify(next)); } catch {}
        return next;
      });
      return;
    }
    const { data: u } = await supabase.auth.getUser();
    await supabase.from("activity_logs").insert({
      user_id: u.user?.id ?? null,
      action,
      details: details ?? null,
    });
  }, []);

  const loadProfile = useCallback(async () => {
    if (!supabase) return;
    const { data: authData } = await supabase.auth.getUser();
    const user = authData.user;
    if (!user) {
      setProfile(null);
      return;
    }
    const { data } = await supabase.from("profiles").select("id,full_name,role,created_at").eq("id", user.id).single();
    if (data) {
      setProfile({ id: data.id, email: user.email, full_name: data.full_name, role: data.role, created_at: data.created_at });
    } else {
      setProfile({ id: user.id, email: user.email, full_name: null, role: "customer" });
    }
  }, []);

  const reload = useCallback(async () => {
    if (!supabase) {
      setProducts(normalizeProducts(readLS(LS_KEYS.products, DEFAULT_PRODUCTS)));
      setCategories(readLS(LS_KEYS.categories, DEFAULT_CATEGORIES));
      setBrands(readLS(LS_KEYS.brands, DEFAULT_BRANDS));
      setCoupons(readLS(LS_KEYS.coupons, DEFAULT_COUPONS));
      setReviews(readLS(LS_KEYS.reviews, DEFAULT_REVIEWS));
      const localSettings = mergeSettings(readLS(LS_KEYS.settings, DEFAULT_SETTINGS));
      setSettings(localSettings);
      const localOrders = readLS<Order[]>(LS_KEYS.orders, []).map((order) => {
        const unpaid = order.payment_status === "unpaid";
        const old = Date.now() - new Date(order.created_at).getTime() > (localSettings.unpaidOrderExpireMinutes ?? 30) * 60000;
        return unpaid && old ? { ...order, status: "cancelled" as OrderStatus, payment_status: "failed" as PaymentStatus } : order;
      });
      writeLS(LS_KEYS.orders, localOrders);
      setOrders(localOrders);
      setMessages(readLS(LS_KEYS.messages, []));
      setLogs(readLS(LS_KEYS.logs, []));
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await loadProfile();
      const [catsRes, brandsRes, prodsRes, couponsRes, reviewsRes, settingsRes] = await Promise.all([
        supabase.from("categories").select("id,slug,name,name_en,icon,image_url,sort_order").order("sort_order"),
        supabase.from("brands").select("id,name").order("name"),
        supabase
          .from("products")
          .select("id,name,name_en,description,description_en,price,old_price,stock,variant_stock,variants,available,published,featured,specs,created_at,categories(slug),brands(name),product_images(url,sort_order)")
          .order("created_at", { ascending: false }),
        supabase.from("coupons").select("id,code,type,value,min_order,active,expires_at,max_uses,used_count,once_per_phone,created_at").order("created_at", { ascending: false }),
        supabase.from("reviews").select("id,product_id,author_name,rating,comment,approved,created_at").order("created_at", { ascending: false }),
        supabase.from("site_settings").select("value").eq("key", "main").maybeSingle(),
      ]);
      if (catsRes.error) throw catsRes.error;
      if (brandsRes.error) throw brandsRes.error;
      if (prodsRes.error) throw prodsRes.error;

      setCategories(
        (catsRes.data ?? []).map((c: any) => ({
          id: c.id,
          slug: c.slug,
          name: c.name,
          nameEn: c.name_en ?? undefined,
          icon: c.icon ?? undefined,
          image: c.image_url ?? "",
          sort_order: c.sort_order ?? 0,
        }))
      );
      setBrands(brandsRes.data ?? []);
      setProducts(
        (prodsRes.data ?? []).map((r: any) => ({
          id: r.id,
          name: r.name,
          nameEn: r.name_en ?? undefined,
          description: r.description ?? "",
          descriptionEn: r.description_en ?? undefined,
          price: r.price !== null && r.price !== undefined ? Number(r.price) : null,
          oldPrice: r.old_price !== null && r.old_price !== undefined ? Number(r.old_price) : null,
          stock: r.stock !== null && r.stock !== undefined ? Number(r.stock) : null,
          variants: Array.isArray(r.variants) ? r.variants : [],
          variantStock: r.variant_stock ?? {},
          available: Boolean(r.available),
          published: Boolean(r.published),
          featured: Boolean(r.featured),
          specs: r.specs ?? {},
          category: r.categories?.slug ?? "",
          brand: r.brands?.name ?? "",
          images: (r.product_images ?? [])
            .slice()
            .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
            .map((img: any) => img.url),
          created_at: r.created_at,
        }))
      );
      if (!couponsRes.error && couponsRes.data) {
        setCoupons(
          couponsRes.data.map((c: any) => ({
            id: c.id,
            code: c.code,
            type: c.type,
            value: Number(c.value),
            minOrder: Number(c.min_order ?? 0),
            active: Boolean(c.active),
            expiresAt: c.expires_at ?? null,
            maxUses: c.max_uses ?? null,
            usedCount: c.used_count ?? 0,
            oncePerPhone: Boolean(c.once_per_phone),
            created_at: c.created_at,
          }))
        );
      }
      if (!reviewsRes.error && reviewsRes.data) {
        setReviews(reviewsRes.data as Review[]);
      }
      if (settingsRes.data?.value) {
        setSettings(mergeSettings(settingsRes.data.value as Partial<SiteSettings>));
      }
    } catch (e: any) {
      setError(e?.message || "تعذر تحميل بيانات المتجر.");
    } finally {
      setLoading(false);
    }
  }, [loadProfile]);

  useEffect(() => {
    reload();
    if (!supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      reload();
    });
    return () => sub.subscription.unsubscribe();
  }, [reload]);

  const signIn = async (email: string, password: string) => {
    if (!supabase) return;
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    if (err) throw new Error(err.message);
    await reload();
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    if (!supabase) return;
    const { error: err } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    if (err) throw new Error(err.message);
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
    setMyOrders([]);
    await reload();
  };

  const updateOwnProfileName = async (fullName: string) => {
    if (!supabase || !profile) return;
    const { error: err } = await supabase.from("profiles").update({ full_name: fullName }).eq("id", profile.id);
    if (err) throw err;
    setProfile({ ...profile, full_name: fullName });
  };

  const changeOwnPassword = async (currentPassword: string, newPassword: string) => {
    if (!supabase || !profile?.email) throw new Error("تعذر التحقق من الحساب.");
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: profile.email,
      password: currentPassword,
    });
    if (authError) throw new Error("كلمة المرور الحالية غير صحيحة.");
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    await recordLog("تغيير كلمة مرور الحساب");
  };

  const loadMyOrders = useCallback(async () => {
    if (!supabase) {
      setMyOrders(readLS(LS_KEYS.orders, []));
      return;
    }
    if (!profile) {
      setMyOrders([]);
      return;
    }
    const { data } = await supabase
      .from("orders")
      .select("*")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false });
    setMyOrders((data as Order[]) ?? []);
  }, [profile]);

  const saveProduct = async (input: Omit<Product, "id"> & { id?: string }) => {
    if (!supabase) {
      const exists = Boolean(input.id && products.some((p) => p.id === input.id));
      const item: Product = {
        ...input,
        id: input.id || String(Date.now()),
        created_at: input.created_at || new Date().toISOString(),
      };
      const next = exists ? products.map((p) => (p.id === item.id ? item : p)) : [item, ...products];
      writeLS(LS_KEYS.products, next);
      setProducts(next);
      await recordLog(exists ? "تعديل منتج" : "إضافة منتج", { name: item.name });
      return;
    }

    const categoryId = input.category ? categories.find((c) => c.slug === input.category)?.id ?? null : null;
    let brandId: string | null = null;
    if (input.brand.trim()) {
      const existingBrand = brands.find((b) => b.name === input.brand.trim());
      if (existingBrand?.id) {
        brandId = existingBrand.id;
      } else {
        const { data: nb, error: bErr } = await supabase
          .from("brands")
          .insert({ name: input.brand.trim() })
          .select("id")
          .single();
        if (bErr) throw bErr;
        brandId = nb.id;
      }
    }

    const payload = {
      name: input.name,
      name_en: input.nameEn || null,
      description: input.description,
      description_en: input.descriptionEn || null,
      category_id: categoryId,
      brand_id: brandId,
      price: input.price,
      old_price: input.oldPrice,
      stock: input.stock,
      variants: input.variants,
      variant_stock: input.variantStock ?? {},
      available: input.available,
      published: input.published,
      featured: input.featured,
      specs: input.specs,
    };

    let productId = input.id;
    if (productId) {
      const { error: upErr } = await supabase.from("products").update(payload).eq("id", productId);
      if (upErr) throw upErr;
      await supabase.from("product_images").delete().eq("product_id", productId);
    } else {
      const { data: inserted, error: inErr } = await supabase.from("products").insert(payload).select("id").single();
      if (inErr) throw inErr;
      productId = inserted.id;
    }

    if (input.images.length && productId) {
      const imgs = input.images.map((url, idx) => ({
        product_id: productId,
        url,
        sort_order: idx,
      }));
      const { error: imgErr } = await supabase.from("product_images").insert(imgs);
      if (imgErr) throw imgErr;
    }
    await recordLog(input.id ? "تعديل منتج" : "إضافة منتج", { name: input.name });
    await reload();
  };

  const quickPatchProduct = async (
    id: string,
    patch: Partial<Pick<Product, "published" | "available" | "featured">>
  ) => {
    if (!supabase) {
      const next = products.map((p) => (p.id === id ? { ...p, ...patch } : p));
      writeLS(LS_KEYS.products, next);
      setProducts(next);
      return;
    }
    const { error: err } = await supabase.from("products").update(patch).eq("id", id);
    if (err) throw err;
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const deleteProduct = async (id: string) => {
    const target = products.find((p) => p.id === id);
    if (!supabase) {
      const next = products.filter((p) => p.id !== id);
      writeLS(LS_KEYS.products, next);
      setProducts(next);
      await recordLog("حذف منتج", { name: target?.name ?? id });
      return;
    }
    const { error: err } = await supabase.from("products").delete().eq("id", id);
    if (err) throw err;
    await recordLog("حذف منتج", { name: target?.name ?? id });
    await reload();
  };

  const saveCategory = async (cat: Category) => {
    if (!supabase) {
      const idx = categories.findIndex((c) => c.slug === cat.slug || (cat.id && c.id === cat.id));
      const item: Category = { ...cat, id: cat.id || `cat-${Date.now()}` };
      const next = idx >= 0 ? categories.map((c, i) => (i === idx ? item : c)) : [...categories, item];
      next.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
      writeLS(LS_KEYS.categories, next);
      setCategories(next);
      await recordLog(idx >= 0 ? "تعديل قسم" : "إضافة قسم", { name: cat.name });
      return;
    }
    const payload = {
      slug: cat.slug,
      name: cat.name,
      name_en: cat.nameEn || null,
      icon: cat.icon || null,
      image_url: cat.image || null,
      sort_order: cat.sort_order ?? 0,
    };
    if (cat.id) {
      const { error: err } = await supabase.from("categories").update(payload).eq("id", cat.id);
      if (err) throw err;
    } else {
      const { error: err } = await supabase.from("categories").insert(payload);
      if (err) throw err;
    }
    await recordLog("حفظ قسم", { name: cat.name });
    await reload();
  };

  const deleteCategory = async (slug: string) => {
    if (!supabase) {
      const next = categories.filter((c) => c.slug !== slug);
      writeLS(LS_KEYS.categories, next);
      setCategories(next);
      await recordLog("حذف قسم", { slug });
      return;
    }
    const { error: err } = await supabase.from("categories").delete().eq("slug", slug);
    if (err) throw err;
    await recordLog("حذف قسم", { slug });
    await reload();
  };

  const saveBrand = async (brand: Brand) => {
    if (!supabase) {
      const idx = brand.id ? brands.findIndex((b) => b.id === brand.id) : -1;
      const item: Brand = { id: brand.id || `brand-${Date.now()}`, name: brand.name };
      const next = idx >= 0 ? brands.map((b, i) => (i === idx ? item : b)) : [...brands, item];
      writeLS(LS_KEYS.brands, next);
      setBrands(next);
      return;
    }
    if (brand.id) {
      const { error: err } = await supabase.from("brands").update({ name: brand.name }).eq("id", brand.id);
      if (err) throw err;
    } else {
      const { error: err } = await supabase.from("brands").insert({ name: brand.name });
      if (err) throw err;
    }
    await reload();
  };

  const deleteBrand = async (name: string) => {
    if (!supabase) {
      const next = brands.filter((b) => b.name !== name);
      writeLS(LS_KEYS.brands, next);
      setBrands(next);
      return;
    }
    const { error: err } = await supabase.from("brands").delete().eq("name", name);
    if (err) throw err;
    await reload();
  };

  const saveCoupon = async (input: Omit<Coupon, "id"> & { id?: string }) => {
    const cleanCode = input.code.trim().toUpperCase();
    if (!supabase) {
      const exists = Boolean(input.id && coupons.some((c) => c.id === input.id));
      const item: Coupon = {
        ...input,
        id: input.id || `coup-${Date.now()}`,
        code: cleanCode,
        created_at: input.created_at || new Date().toISOString(),
      };
      const next = exists ? coupons.map((c) => (c.id === item.id ? item : c)) : [item, ...coupons];
      writeLS(LS_KEYS.coupons, next);
      setCoupons(next);
      await recordLog("حفظ كود خصم", { code: cleanCode });
      return;
    }
    const payload = {
      code: cleanCode,
      type: input.type,
      value: input.value,
      min_order: input.minOrder,
      active: input.active,
      expires_at: input.expiresAt ?? null,
      max_uses: input.maxUses ?? null,
      once_per_phone: input.oncePerPhone ?? false,
    };
    if (input.id) {
      const { error: err } = await supabase.from("coupons").update(payload).eq("id", input.id);
      if (err) throw err;
    } else {
      const { error: err } = await supabase.from("coupons").insert(payload);
      if (err) throw err;
    }
    await recordLog("حفظ كود خصم", { code: cleanCode });
    await reload();
  };

  const deleteCoupon = async (id: string) => {
    if (!supabase) {
      const next = coupons.filter((c) => c.id !== id);
      writeLS(LS_KEYS.coupons, next);
      setCoupons(next);
      return;
    }
    const { error: err } = await supabase.from("coupons").delete().eq("id", id);
    if (err) throw err;
    await reload();
  };

  const addReview = async (input: { product_id: string; author_name: string; rating: number; comment: string }) => {
    if (!supabase) {
      const entry: Review = {
        id: `rev-${Date.now()}`,
        ...input,
        approved: false,
        created_at: new Date().toISOString(),
      };
      const next = [entry, ...reviews];
      writeLS(LS_KEYS.reviews, next);
      setReviews(next);
      return;
    }
    const { data: u } = await supabase.auth.getUser();
    const { data, error: err } = await supabase
      .from("reviews")
      .insert({ ...input, user_id: u.user?.id ?? null, approved: false })
      .select("id,product_id,author_name,rating,comment,approved,created_at")
      .single();
    if (err) throw err;
    setReviews((prev) => [data as Review, ...prev]);
  };


  const approveReview = async (id: string, approved: boolean) => {
    if (!supabase) {
      const next = reviews.map((review) =>
        review.id === id ? { ...review, approved } : review
      );
      writeLS(LS_KEYS.reviews, next);
      setReviews(next);
      return;
    }
    const { error: err } = await supabase.from("reviews").update({ approved }).eq("id", id);
    if (err) throw err;
    await reload();
  };

  const deleteReview = async (id: string) => {
    if (!supabase) {
      const next = reviews.filter((r) => r.id !== id);
      writeLS(LS_KEYS.reviews, next);
      setReviews(next);
      return;
    }
    const { error: err } = await supabase.from("reviews").delete().eq("id", id);
    if (err) throw err;
    setReviews((prev) => prev.filter((r) => r.id !== id));
  };

  const saveSettings = async (next: SiteSettings) => {
    const merged = mergeSettings(next);
    const publicSafe: SiteSettings = {
      ...merged,
      notificationToken: "",
      whatsappApiToken: "",
      notificationApiUrl: "",
      whatsappApiUrl: "",
      slackWebhookUrl: "",
      sheetsWebhookUrl: "",
    };
    if (!supabase) {
      writeLS(LS_KEYS.settings, publicSafe);
      setSettings(publicSafe);
      await recordLog("تحديث إعدادات الموقع");
      return;
    }
    const { error: err } = await supabase
      .from("site_settings")
      .upsert({ key: "main", value: publicSafe, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (err) throw err;
    if (next.notificationToken || next.whatsappApiToken || next.slackWebhookUrl || next.sheetsWebhookUrl) {
      const { error: secretErr } = await supabase.from("integration_secrets").upsert({
        key: "main",
        value: {
          notificationApiUrl: next.notificationApiUrl,
          notificationToken: next.notificationToken,
          whatsappApiUrl: next.whatsappApiUrl,
          whatsappApiToken: next.whatsappApiToken,
          slackWebhookUrl: next.slackWebhookUrl,
          sheetsWebhookUrl: next.sheetsWebhookUrl,
        },
        updated_at: new Date().toISOString(),
      });
      if (secretErr) throw secretErr;
    }
    setSettings(publicSafe);
    await recordLog("تحديث إعدادات الموقع");
  };

  const notifyOrderExternal = async (order: Order, event = "new_order") => {
    const payload = {
      event,
      orderId: order.id,
      customerName: order.customer_name,
      phone: order.phone,
      neighborhood: order.neighborhood,
      tier: order.delivery_tier,
      slot: order.delivery_slot,
      distanceKm: order.delivery_distance_km,
      total: order.total,
      paymentMethod: order.payment_method,
      status: order.status,
    };
    const endpoints: Array<{ url: string; token?: string }> = [];
    if (settings.notificationApiUrl) endpoints.push({ url: settings.notificationApiUrl, token: settings.notificationToken });
    if (settings.whatsappApiUrl) endpoints.push({ url: settings.whatsappApiUrl, token: settings.whatsappApiToken });
    if (settings.slackWebhookUrl) endpoints.push({ url: settings.slackWebhookUrl });
    if (settings.sheetsWebhookUrl) endpoints.push({ url: settings.sheetsWebhookUrl });
    if (!endpoints.length) return;
    try {
      await Promise.allSettled(
        endpoints.map(({ url, token }) =>
          fetch(url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify(payload),
          })
        )
      );
    } catch {}
  };

  const submitOrder = async (input: Omit<Order, "id" | "status" | "created_at">): Promise<Order> => {
    const stockCheck = validateOrderStock(input.items, products);
    if (!stockCheck.ok) {
      const matched = products.find((p) => p.id === stockCheck.productId);
      const displayName = matched ? prodName(matched) : stockCheck.productName;
      throw new Error(
        stockCheck.reason === "unavailable"
          ? t("product_out_of_stock", { name: displayName })
          : t("insufficient_stock", { name: displayName, n: stockCheck.availableQty })
      );
    }

    if (!supabase) {
      // Recalculate totals from authoritative product prices and coupons in local mode
      const pricedItems = input.items.map((item) => {
        const matched = products.find((p) => p.id === item.id);
        return { ...item, price: matched ? matched.price : item.price };
      });
      const baseSubtotal = pricedItems.reduce((s, it) => s + (it.price ?? 0) * it.qty, 0);
      const couponCheck = input.coupon_code
        ? validateCoupon(input.coupon_code, coupons, baseSubtotal, input.phone)
        : null;
      const validCoupon = couponCheck && couponCheck.ok ? couponCheck.coupon : null;
      const basePricing = calculateOrderTotals({
        items: pricedItems,
        coupon: validCoupon,
        shippingFee: 0,
        freeShippingOver: 0,
      });
      const neighborhood = settings.neighborhoods.find(
        (n) => n.id === input.neighborhood || n.name === input.neighborhood
      );
      const delivery = neighborhood
        ? calculateRiyadhDelivery(
            basePricing.subtotal - basePricing.discount,
            neighborhood,
            settings.storeLatitude,
            settings.storeLongitude
          )
        : null;
      if (!delivery?.ok) throw new Error("التوصيل داخل الرياض فقط");

      const order: Order = {
        ...input,
        id: `ORD-${Date.now().toString().slice(-6)}`,
        items: pricedItems,
        coupon_code: validCoupon?.code,
        discount: basePricing.discount,
        shipping_fee: delivery.fee,
        total: basePricing.subtotal - basePricing.discount + delivery.fee,
        neighborhood: neighborhood?.name,
        delivery_distance_km: delivery.distanceKm,
        delivery_tier: delivery.tier,
        delivery_window: delivery.window === "today_before_4"
          ? "4–8 مساءً"
          : delivery.window === "today_or_tomorrow"
            ? "4–8 مساءً / 8–11 مساءً"
            : "8–11 مساءً",
        status: "new",
        payment_status: input.payment_status ?? "unpaid",
        created_at: new Date().toISOString(),
      };
      const updatedProducts = applyStockDelta(products, order.items, -1);
      const nextOrders = [order, ...orders];
      if (validCoupon) {
        const nextCoupons = coupons.map((coupon) =>
          coupon.id === validCoupon.id
            ? { ...coupon, usedCount: (coupon.usedCount ?? 0) + 1 }
            : coupon
        );
        writeLS(LS_KEYS.coupons, nextCoupons);
        setCoupons(nextCoupons);
        if (validCoupon.oncePerPhone) {
          try {
            localStorage.setItem(
              `an_coupon_phone_${validCoupon.code}_${input.phone.replace(/\D/g, "")}`,
              "1"
            );
          } catch {}
        }
      }
      writeLS(LS_KEYS.products, updatedProducts);
      writeLS(LS_KEYS.orders, nextOrders);
      setProducts(updatedProducts);
      setOrders(nextOrders);
      void notifyOrderExternal(order);
      return order;
    }

    const { data, error: err } = await supabase.rpc("place_order", {
      p_customer_name: input.customer_name,
      p_phone: input.phone,
      p_city: input.city,
      p_address: input.address,
      p_notes: input.notes,
      p_payment_method: input.payment_method ?? null,
      p_coupon_code: input.coupon_code ?? null,
      p_items: input.items,
      p_neighborhood: input.neighborhood ?? null,
      p_delivery_slot: input.delivery_slot ?? null,
      p_latitude: input.latitude ?? null,
      p_longitude: input.longitude ?? null,
    });
    if (err) throw new Error(err.message);
    const created = (Array.isArray(data) ? data[0] : data) as Order;
    setProducts((prev) => applyStockDelta(prev, created.items ?? input.items, -1));
    void notifyOrderExternal(created);
    return created;
  };

  const createOnlinePayment = async (
    orderId: string,
    provider: string,
    _callbackUrl: string
  ): Promise<{ url?: string }> => {
    if (!supabase) return {};
    const { data, error: err } = await supabase.functions.invoke("create-payment", {
      body: { orderId, provider },
    });
    if (err) throw err;
    if (data?.error) throw new Error(String(data.error));
    return { url: typeof data?.url === "string" ? data.url : undefined };
  };

  const verifyOnlinePayment = async (orderId: string, paymentId: string, provider: string) => {
    if (!supabase) {
      // Demo sandbox mode: mark order paid locally
      const existing = orders.find((o) => o.id === orderId);
      if (!existing) throw new Error("Order not found");
      if (existing.payment_status === "paid") {
        return { paid: existing.payment_ref === paymentId };
      }
      const next = orders.map((o) =>
        o.id === orderId
          ? { ...o, payment_status: "paid" as PaymentStatus, payment_ref: paymentId, status: "processing" as OrderStatus }
          : o
      );
      writeLS(LS_KEYS.orders, next);
      setOrders(next);
      return { paid: true };
    }
    const { data, error: err } = await supabase.functions.invoke("verify-payment", {
      body: { orderId, paymentId, provider },
    });
    if (err) throw err;
    return { paid: Boolean(data?.paid) };
  };

  const trackOrder = async (orderId: string, phoneLast4: string): Promise<Order | null> => {
    const cleanId = orderId.trim().replace(/^#/, "");
    const cleanDigits = phoneLast4.replace(/\D/g, "").slice(-4);
    if (!cleanId || cleanDigits.length < 4) return null;

    if (!supabase) {
      const all = readLS<Order[]>(LS_KEYS.orders, []);
      return (
        all.find(
          (o) =>
            o.id.toLowerCase() === cleanId.toLowerCase() &&
            o.phone.replace(/\D/g, "").slice(-4) === cleanDigits
        ) ?? null
      );
    }
    const { data, error: err } = await supabase.rpc("track_order", {
      p_order_id: cleanId,
      p_phone_last4: cleanDigits,
    });
    if (err || !data || !data.length) return null;
    return data[0] as Order;
  };

  const loadAdminInbox = useCallback(async () => {
    if (!supabase) {
      setOrders(readLS(LS_KEYS.orders, []));
      setMessages(readLS(LS_KEYS.messages, []));
      return;
    }
    const [ordRes, msgRes] = await Promise.all([
      supabase.from("orders").select("*").order("created_at", { ascending: false }),
      supabase.from("contact_messages").select("*").order("created_at", { ascending: false }),
    ]);
    if (!ordRes.error && ordRes.data) setOrders(ordRes.data as Order[]);
    if (!msgRes.error && msgRes.data) setMessages(msgRes.data as ContactMessage[]);
  }, []);

  const updateOrderStatus = async (id: string, status: OrderStatus, paymentStatus?: PaymentStatus) => {
    const existing = orders.find((o) => o.id === id);
    if (!supabase) {
      let nextProducts = products;
      if (existing && existing.status !== "cancelled" && status === "cancelled") {
        nextProducts = applyStockDelta(products, existing.items, 1);
      } else if (existing && existing.status === "cancelled" && status !== "cancelled") {
        nextProducts = applyStockDelta(products, existing.items, -1);
      }
      if (nextProducts !== products) {
        writeLS(LS_KEYS.products, nextProducts);
        setProducts(nextProducts);
      }
      const next = orders.map((o) =>
        o.id === id ? { ...o, status, ...(paymentStatus ? { payment_status: paymentStatus } : {}) } : o
      );
      writeLS(LS_KEYS.orders, next);
      setOrders(next);
      if (existing && (status === "processing" || status === "completed")) {
        void notifyOrderExternal({ ...existing, status }, "order_status");
      }
      await recordLog("تحديث حالة طلب", { id, status, paymentStatus });
      return;
    }
    const patch: any = { status };
    if (paymentStatus) patch.payment_status = paymentStatus;
    const { error: err } = await supabase.from("orders").update(patch).eq("id", id);
    if (err) throw err;
    if (existing && (status === "processing" || status === "completed")) {
      void notifyOrderExternal({ ...existing, status }, "order_status");
    }
    if (existing && existing.status !== "cancelled" && status === "cancelled") {
      setProducts((prev) => applyStockDelta(prev, existing.items, 1));
    } else if (existing && existing.status === "cancelled" && status !== "cancelled") {
      setProducts((prev) => applyStockDelta(prev, existing.items, -1));
    }
    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, status, ...(paymentStatus ? { payment_status: paymentStatus } : {}) } : o))
    );
    await recordLog("تحديث حالة طلب", { id, status, paymentStatus });
  };

  const deleteOrder = async (id: string) => {
    if (!supabase) {
      const next = orders.filter((o) => o.id !== id);
      writeLS(LS_KEYS.orders, next);
      setOrders(next);
      return;
    }
    const { error: err } = await supabase.from("orders").delete().eq("id", id);
    if (err) throw err;
    setOrders((prev) => prev.filter((o) => o.id !== id));
  };

  const submitMessage = async (msg: { name: string; phone: string; message: string }) => {
    if (!supabase) {
      const entry: ContactMessage = {
        id: `MSG-${Date.now()}`,
        ...msg,
        status: "new",
        created_at: new Date().toISOString(),
      };
      const next = [entry, ...messages];
      writeLS(LS_KEYS.messages, next);
      setMessages(next);
      return;
    }
    const { error: err } = await supabase.from("contact_messages").insert(msg);
    if (err) throw err;
  };

  const updateMessageStatus = async (id: string, status: MessageStatus) => {
    if (!supabase) {
      const next = messages.map((m) => (m.id === id ? { ...m, status } : m));
      writeLS(LS_KEYS.messages, next);
      setMessages(next);
      return;
    }
    const { error: err } = await supabase.from("contact_messages").update({ status }).eq("id", id);
    if (err) throw err;
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
  };

  const deleteMessage = async (id: string) => {
    if (!supabase) {
      const next = messages.filter((m) => m.id !== id);
      writeLS(LS_KEYS.messages, next);
      setMessages(next);
      return;
    }
    const { error: err } = await supabase.from("contact_messages").delete().eq("id", id);
    if (err) throw err;
    setMessages((prev) => prev.filter((m) => m.id !== id));
  };

  const loadUsersAndLogs = useCallback(async () => {
    if (!supabase) {
      setLogs(readLS(LS_KEYS.logs, []));
      return;
    }
    const [profRes, logRes] = await Promise.all([
      supabase.from("profiles").select("id,full_name,role,created_at").order("created_at", { ascending: false }),
      supabase.from("activity_logs").select("id,user_id,action,details,created_at").order("created_at", { ascending: false }).limit(60),
    ]);
    if (!profRes.error && profRes.data) setProfiles(profRes.data as UserProfile[]);
    if (!logRes.error && logRes.data) setLogs(logRes.data as ActivityLog[]);
  }, []);

  const updateUserRole = async (userId: string, role: UserRole) => {
    if (!supabase) return;
    const { error: err } = await supabase.from("profiles").update({ role }).eq("id", userId);
    if (err) throw err;
    setProfiles((prev) => prev.map((p) => (p.id === userId ? { ...p, role } : p)));
    await recordLog("تغيير صلاحية مستخدم", { userId, role });
  };

  const addEmployee = async (
    email: string,
    fullName: string,
    role: Exclude<UserRole, "customer">,
    password: string
  ) => {
    if (!supabase) throw new Error("Employee management requires Supabase.");
    const { data, error } = await supabase.functions.invoke("create-employee", {
      body: { action: "create", email: email.trim(), fullName: fullName.trim(), role, password },
    });
    if (data?.error) throw new Error(String(data.error));
    if (error) throw new Error("لم يتم نشر دالة create-employee في Supabase أو حدثت مشكلة في الاتصال بها.");
    await loadUsersAndLogs();
    await recordLog("إضافة موظف", { email: email.trim(), role });
  };

  const setEmployeePassword = async (userId: string, password: string) => {
    if (!supabase) throw new Error("Employee management requires Supabase.");
    const { data, error } = await supabase.functions.invoke("create-employee", {
      body: { action: "set_password", userId, password },
    });
    if (data?.error) throw new Error(String(data.error));
    if (error) throw new Error("لم يتم نشر دالة create-employee في Supabase أو حدثت مشكلة في الاتصال بها.");
    await recordLog("تغيير كلمة مرور موظف", { userId });
  };

  const exportBackup = (): BackupPayload => ({
    version: 2,
    exportedAt: new Date().toISOString(),
    products,
    categories,
    brands,
    coupons,
    reviews,
    settings,
  });

  const importBackup = async (payload: BackupPayload) => {
    if (!payload || typeof payload !== "object" || !Array.isArray(payload.products)) {
      throw new Error("ملف النسخة الاحتياطية غير صالح.");
    }
    if (!supabase) {
      const cats = Array.isArray(payload.categories) ? payload.categories : categories;
      const brs = Array.isArray(payload.brands) ? payload.brands : brands;
      const cps = Array.isArray(payload.coupons) ? payload.coupons : coupons;
      const revs = Array.isArray(payload.reviews) ? payload.reviews : reviews;
      const sets = mergeSettings(payload.settings);
      writeLS(LS_KEYS.categories, cats);
      writeLS(LS_KEYS.brands, brs);
      writeLS(LS_KEYS.coupons, cps);
      writeLS(LS_KEYS.reviews, revs);
      writeLS(LS_KEYS.settings, sets);
      const normalizedProds = normalizeProducts(payload.products);
      writeLS(LS_KEYS.products, normalizedProds);
      setCategories(cats);
      setBrands(brs);
      setCoupons(cps);
      setReviews(revs);
      setSettings(sets);
      setProducts(normalizedProds);
      await recordLog("استيراد نسخة احتياطية");
      return;
    }
    if (payload.settings) await saveSettings(payload.settings);
    if (Array.isArray(payload.coupons)) {
      for (const c of payload.coupons) {
        await saveCoupon({ code: c.code, type: c.type, value: c.value, minOrder: c.minOrder, active: c.active });
      }
    }
    await recordLog("استيراد نسخة احتياطية");
  };

  const resetDemoData = () => {
    if (supabase) return;
    Object.values(LS_KEYS).forEach((k) => {
      try { localStorage.removeItem(k); } catch {}
    });
    setProducts(DEFAULT_PRODUCTS);
    setCategories(DEFAULT_CATEGORIES);
    setBrands(DEFAULT_BRANDS);
    setCoupons(DEFAULT_COUPONS);
    setReviews(DEFAULT_REVIEWS);
    setSettings(DEFAULT_SETTINGS);
    setVisitorThemeOverride(null);
    setOrders([]);
    setMessages([]);
    setLogs([]);
  };

  return (
    <DataCtx.Provider
      value={{
        isSupabase,
        paymentProvider,
        moyasarKey,
        loading,
        error,
        products,
        categories,
        brands,
        coupons,
        reviews,
        settings,
        activeTheme,
        setVisitorTheme,
        orders,
        myOrders,
        messages,
        profiles,
        logs,
        profile,
        isStaff,
        isAdmin,
        reload,
        signIn,
        signUp,
        signOut,
        updateOwnProfileName,
        changeOwnPassword,
        loadMyOrders,
        saveProduct,
        quickPatchProduct,
        deleteProduct,
        saveCategory,
        deleteCategory,
        saveBrand,
        deleteBrand,
        saveCoupon,
        deleteCoupon,
        addReview,
        approveReview,
        deleteReview,
        saveSettings,
        submitOrder,
        createOnlinePayment,
        verifyOnlinePayment,
        trackOrder,
        updateOrderStatus,
        deleteOrder,
        submitMessage,
        updateMessageStatus,
        deleteMessage,
        loadAdminInbox,
        loadUsersAndLogs,
        updateUserRole,
        addEmployee,
        setEmployeePassword,
        exportBackup,
        importBackup,
        resetDemoData,
      }}
    >
      {children}
    </DataCtx.Provider>
  );
}
