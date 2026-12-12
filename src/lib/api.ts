import { useData } from "./data";
export type { Category, Product, Brand, SiteSettings, Order, ContactMessage } from "./types";

/** Convenience hooks backed by the shared DataProvider cache. */
export function useProducts(includeUnpublished = false) {
  const { products, loading, error } = useData();
  const data = includeUnpublished ? products : products.filter((p) => p.published);
  return { data, loading, error: Boolean(error), errorMessage: error };
}

export function useCategories() {
  const { categories, loading, error } = useData();
  return { data: categories, loading, error: Boolean(error), errorMessage: error };
}

export function useBrands() {
  const { brands, loading, error } = useData();
  return { data: brands, loading, error: Boolean(error), errorMessage: error };
}
