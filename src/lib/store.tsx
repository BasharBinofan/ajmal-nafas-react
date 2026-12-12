import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { clampQtyByStock } from "./commerce";
import { useData } from "./data";
import { useI18n } from "./i18n";
import { supabase } from "./supabase";

export type CartEntry = { id: string; variant?: string; qty: number };

const entryKey = (id: string, variant?: string) => `${id}::${variant || ""}`;

type Store = {
  cart: CartEntry[];
  cartCount: number;
  favs: string[];
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addCart: (id: string, qty?: number, variant?: string) => void;
  setQty: (id: string, qty: number, variant?: string) => void;
  removeCart: (id: string, variant?: string) => void;
  clearCart: () => void;
  toggleFav: (id: string) => void;
  toast: string | null;
  notify: (msg: string) => void;
};

const Ctx = createContext<Store>(null!);
export const useStore = () => useContext(Ctx);

function readCart(): CartEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem("an_cart") || "[]");
    if (!Array.isArray(raw)) return [];
    const map = new Map<string, CartEntry>();
    for (const item of raw) {
      if (typeof item === "string") {
        const k = entryKey(item);
        const prev = map.get(k);
        map.set(k, { id: item, qty: (prev?.qty ?? 0) + 1 });
      } else if (item && typeof item.id === "string") {
        const variant = typeof item.variant === "string" && item.variant ? item.variant : undefined;
        const k = entryKey(item.id, variant);
        const prev = map.get(k);
        map.set(k, { id: item.id, variant, qty: (prev?.qty ?? 0) + (Number(item.qty) || 1) });
      }
    }
    return Array.from(map.values());
  } catch {
    return [];
  }
}

function readFavs(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem("an_fav") || "[]");
    return Array.isArray(raw) ? raw.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { profile, products } = useData();
  const { t, prodName } = useI18n();
  const [cart, setCart] = useState<CartEntry[]>(readCart);
  const [favs, setFavs] = useState<string[]>(readFavs);
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try { localStorage.setItem("an_cart", JSON.stringify(cart)); } catch {}
  }, [cart]);

  useEffect(() => {
    try { localStorage.setItem("an_fav", JSON.stringify(favs)); } catch {}
  }, [favs]);

  useEffect(() => {
    if (!supabase || !profile) return;
    supabase
      .from("favorites")
      .select("product_id")
      .eq("user_id", profile.id)
      .then(({ data }) => {
        if (!data) return;
        const remoteIds = data.map((r: any) => r.product_id as string);
        setFavs((local) => Array.from(new Set([...remoteIds, ...local])));
      });
  }, [profile]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const notify = (msg: string) => setToast(msg);

  const addCart = (id: string, qty = 1, variant?: string) => {
    const k = entryKey(id, variant);
    const product = products.find((p) => p.id === id);
    if (product && !product.available) {
      notify(t("product_out_of_stock", { name: prodName(product) }));
      return;
    }
    const otherQty = cart
      .filter((x) => x.id === id && entryKey(x.id, x.variant) !== k)
      .reduce((s, x) => s + x.qty, 0);
    const currentQty = cart.find((x) => entryKey(x.id, x.variant) === k)?.qty ?? 0;
    const { qty: nextQty, capped } = clampQtyByStock(product, currentQty + Math.max(1, qty), otherQty, variant);

    if (nextQty <= currentQty && capped) {
      notify(t("stock_limit_reached", { max: product?.stock ?? 0 }));
      return;
    }

    setCart((c) => {
      const found = c.find((x) => entryKey(x.id, x.variant) === k);
      if (found) return c.map((x) => (entryKey(x.id, x.variant) === k ? { ...x, qty: nextQty } : x));
      return [...c, { id, ...(variant ? { variant } : {}), qty: nextQty }];
    });
    notify(capped ? t("stock_limit_reached", { max: product?.stock ?? 0 }) : t("added_to_cart"));
  };

  const setQty = (id: string, qty: number, variant?: string) => {
    const k = entryKey(id, variant);
    if (qty <= 0) {
      setCart((c) => c.filter((x) => entryKey(x.id, x.variant) !== k));
      return;
    }
    const product = products.find((p) => p.id === id);
    const otherQty = cart
      .filter((x) => x.id === id && entryKey(x.id, x.variant) !== k)
      .reduce((s, x) => s + x.qty, 0);
    const { qty: nextQty, capped } = clampQtyByStock(product, qty, otherQty, variant);
    if (nextQty <= 0) {
      setCart((c) => c.filter((x) => entryKey(x.id, x.variant) !== k));
      notify(t("stock_limit_reached", { max: product?.stock ?? 0 }));
      return;
    }
    if (capped) notify(t("stock_limit_reached", { max: product?.stock ?? 0 }));
    setCart((c) => c.map((x) => (entryKey(x.id, x.variant) === k ? { ...x, qty: nextQty } : x)));
  };

  const removeCart = (id: string, variant?: string) => {
    const k = entryKey(id, variant);
    setCart((c) => c.filter((x) => entryKey(x.id, x.variant) !== k));
  };

  const clearCart = () => setCart([]);

  const toggleFav = async (id: string) => {
    const exists = favs.includes(id);
    setFavs((f) => (exists ? f.filter((x) => x !== id) : [...f, id]));
    notify(exists ? t("removed_from_fav") : t("added_to_fav"));

    if (supabase && profile) {
      if (exists) {
        await supabase.from("favorites").delete().eq("user_id", profile.id).eq("product_id", id);
      } else {
        await supabase.from("favorites").upsert({ user_id: profile.id, product_id: id });
      }
    }
  };

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <Ctx.Provider
      value={{
        cart,
        cartCount,
        favs,
        cartOpen,
        setCartOpen,
        addCart,
        setQty,
        removeCart,
        clearCart,
        toggleFav,
        toast,
        notify,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
