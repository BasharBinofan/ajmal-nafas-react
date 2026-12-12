import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { getVisibleSpecs, VARIANT_IMG_PREFIX } from "../../lib/commerce";
import { downloadCsv, parseCsv } from "../../lib/csv";
import { useData } from "../../lib/data";
import { useI18n } from "../../lib/i18n";
import { uploadSiteImage } from "../../lib/imageUpload";
import { useStore } from "../../lib/store";
import { Product } from "../../lib/types";
import ConfirmDialog, { ConfirmState } from "../ConfirmDialog";
import { CategoryArtwork, IconClose, IconDownload } from "../Icons";

type SpecPair = { k: string; v: string };

type FormState = {
  id?: string;
  name: string;
  nameEn: string;
  category: string;
  brand: string;
  price: string;
  oldPrice: string;
  stock: string;
  variantsText: string;
  variantStockText: string;
  available: boolean;
  published: boolean;
  featured: boolean;
  description: string;
  descriptionEn: string;
  specs: SpecPair[];
  variantImgs: Record<string, number>;
  images: string[];
};

const EMPTY_FORM = (defaultCat: string): FormState => ({
  name: "",
  nameEn: "",
  category: defaultCat,
  brand: "",
  price: "",
  oldPrice: "",
  stock: "",
  variantsText: "",
  variantStockText: "",
  available: true,
  published: true,
  featured: false,
  description: "",
  descriptionEn: "",
  specs: [{ k: "النوع", v: "" }],
  variantImgs: {},
  images: [],
});

function toForm(p: Product): FormState {
  const entries = getVisibleSpecs(p.specs);
  const variantImgs: Record<string, number> = {};
  for (const [k, v] of Object.entries(p.specs || {})) {
    if (k.startsWith(VARIANT_IMG_PREFIX)) {
      const idx = Number(v);
      if (!Number.isNaN(idx) && idx >= 0) {
        variantImgs[k.slice(VARIANT_IMG_PREFIX.length)] = idx;
      }
    }
  }
  return {
    id: p.id,
    name: p.name,
    nameEn: p.nameEn ?? "",
    category: p.category,
    brand: p.brand,
    price: p.price !== null ? String(p.price) : "",
    oldPrice: p.oldPrice !== null ? String(p.oldPrice) : "",
    stock: p.stock !== null ? String(p.stock) : "",
    variantsText: p.variants.join("، "),
    variantStockText: Object.entries(p.variantStock ?? {}).map(([variant, stock]) => `${variant}:${stock ?? ""}`).join("، "),
    available: p.available,
    published: p.published,
    featured: p.featured,
    description: p.description,
    descriptionEn: p.descriptionEn ?? "",
    specs: entries.length ? entries.map(([k, v]) => ({ k, v })) : [{ k: "", v: "" }],
    variantImgs,
    images: [...p.images],
  };
}

export default function ProductsManager() {
  const { products, categories, brands, settings, saveProduct, quickPatchProduct, deleteProduct } = useData();
  const { notify } = useStore();
  const { lang, t, trText, catName: trCat, prodName } = useI18n();
  const isEn = lang === "en";

  const [editing, setEditing] = useState<FormState | null>(null);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) setEditing(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editing, saving]);

  const getCatLabel = (slug: string) => {
    const found = categories.find((c) => c.slug === slug);
    return found ? trCat(found) : isEn ? "Uncategorized" : "بدون قسم";
  };

  const currency = trText(settings.currency, settings.currencyEn);

  const filtered = products.filter((p) => {
    if (catFilter && p.category !== catFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return `${p.name} ${p.nameEn ?? ""} ${p.brand} ${getCatLabel(p.category)}`.toLowerCase().includes(q);
  });

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length || !editing) return;
    setUploading(true);
    setErr(null);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const url = await uploadSiteImage(file, "products");
        uploaded.push(url);
      }
      setEditing((prev) => (prev ? { ...prev, images: [...prev.images, ...uploaded] } : prev));
      notify(isEn ? "Images added" : "تمت إضافة الصور بنجاح");
    } catch (error: any) {
      setErr(error?.message || "Upload error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const addImageUrl = () => {
    const url = imageUrlInput.trim();
    if (!url || !editing) return;
    setEditing({ ...editing, images: [...editing.images, url] });
    setImageUrlInput("");
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    if (!editing) return;
    const target = idx + dir;
    if (target < 0 || target >= editing.images.length) return;
    const copy = [...editing.images];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    const nextVariantImgs: Record<string, number> = {};
    for (const [variant, vIdx] of Object.entries(editing.variantImgs)) {
      if (vIdx === idx) nextVariantImgs[variant] = target;
      else if (vIdx === target) nextVariantImgs[variant] = idx;
      else nextVariantImgs[variant] = vIdx;
    }
    setEditing({ ...editing, images: copy, variantImgs: nextVariantImgs });
  };

  const removeImage = (idx: number) => {
    if (!editing) return;
    const nextVariantImgs: Record<string, number> = {};
    for (const [variant, vIdx] of Object.entries(editing.variantImgs)) {
      if (vIdx === idx) continue;
      nextVariantImgs[variant] = vIdx > idx ? vIdx - 1 : vIdx;
    }
    setEditing({
      ...editing,
      images: editing.images.filter((_, i) => i !== idx),
      variantImgs: nextVariantImgs,
    });
  };

  const applyEshishaTemplate = () => {
    if (!editing) return;
    setEditing({
      ...editing,
      specs: [
        { k: "عدد السحبات", v: "50,000 سحبة" },
        { k: "النيكوتين", v: "50mg (5%)" },
        { k: "البطارية", v: "850mAh Type-C" },
        { k: "المميزات", v: "شاشة رقمية + تحكم هواء" },
      ],
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) return;
    setErr(null);
    setSaving(true);
    try {
      const specsObj: Record<string, string> = {};
      for (const row of editing.specs) {
        if (row.k.trim() && row.v.trim()) specsObj[row.k.trim()] = row.v.trim();
      }
      const parsedPrice = editing.price.trim() === "" ? null : Number(editing.price);
      const parsedOld = editing.oldPrice.trim() === "" ? null : Number(editing.oldPrice);
      const parsedStock = editing.stock.trim() === "" ? null : Number(editing.stock);
      const variants = editing.variantsText
        .split(/[،,]/)
        .map((v) => v.trim())
        .filter(Boolean);
      const variantStock: Record<string, number | null> = {};
      for (const entry of editing.variantStockText.split(/[،,]/).map((v) => v.trim()).filter(Boolean)) {
        const separator = entry.lastIndexOf(":");
        if (separator <= 0) continue;
        const variant = entry.slice(0, separator).trim();
        const stockText = entry.slice(separator + 1).trim();
        if (variant) variantStock[variant] = stockText ? Number(stockText) : null;
      }
      for (const v of variants) {
        const linkedIdx = editing.variantImgs[v];
        if (linkedIdx !== undefined && linkedIdx >= 0 && linkedIdx < editing.images.length) {
          specsObj[`${VARIANT_IMG_PREFIX}${v}`] = String(linkedIdx);
        }
      }

      await saveProduct({
        id: editing.id,
        name: editing.name.trim(),
        nameEn: editing.nameEn.trim() || undefined,
        category: editing.category,
        brand: editing.brand.trim(),
        price: parsedPrice !== null && !Number.isNaN(parsedPrice) ? parsedPrice : null,
        oldPrice: parsedOld !== null && !Number.isNaN(parsedOld) ? parsedOld : null,
        stock: parsedStock !== null && !Number.isNaN(parsedStock) ? parsedStock : null,
        variants,
        variantStock,
        available: editing.available,
        published: editing.published,
        featured: editing.featured,
        description: editing.description.trim(),
        descriptionEn: editing.descriptionEn.trim() || undefined,
        specs: specsObj,
        images: editing.images,
      });
      notify(isEn ? "Product saved" : editing.id ? "تم تحديث المنتج" : "تمت إضافة المنتج");
      setEditing(null);
    } catch (error: any) {
      setErr(error?.message || "Save error");
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async (p: Product) => {
    try {
      await saveProduct({
        name: `${p.name} (نسخة)`,
        nameEn: p.nameEn ? `${p.nameEn} (Copy)` : undefined,
        category: p.category,
        brand: p.brand,
        price: p.price,
        oldPrice: p.oldPrice,
        stock: p.stock,
        variants: [...p.variants],
        available: p.available,
        published: false,
        featured: false,
        description: p.description,
        descriptionEn: p.descriptionEn,
        specs: { ...p.specs },
        images: [...p.images],
      });
      notify(isEn ? "Product duplicated as draft" : "تم نسخ المنتج كمسودة");
    } catch (error: any) {
      setErr(error?.message || "Error");
    }
  };

  const handleDelete = (p: Product) => {
    setConfirmState({
      title: isEn ? "Delete Product" : "حذف المنتج",
      message: isEn ? `Delete "${prodName(p)}"?` : `هل تريد حذف "${p.name}"؟`,
      confirmLabel: isEn ? "Delete" : "حذف",
      danger: true,
      onConfirm: async () => {
        try {
          await deleteProduct(p.id);
          notify(isEn ? "Product deleted" : "تم حذف المنتج");
          if (editing?.id === p.id) setEditing(null);
        } catch (error: any) {
          setErr(error?.message || "Error");
        }
      },
    });
  };

  const handleImportCsv = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null);
    try {
      const rows = parseCsv(await file.text());
      if (rows.length < 2) throw new Error(isEn ? "CSV is empty" : "ملف CSV فارغ");
      const headers = rows[0].map((header) => header.trim().toLowerCase());
      const get = (row: string[], name: string) => row[headers.indexOf(name)]?.trim() ?? "";
      let imported = 0;
      for (const row of rows.slice(1)) {
        const name = get(row, "name (ar)") || get(row, "name");
        if (!name) continue;
        await saveProduct({
          name,
          nameEn: get(row, "name (en)") || undefined,
          category: get(row, "category") || categories[0]?.slug || "molasses",
          brand: get(row, "brand"),
          price: get(row, "price") ? Number(get(row, "price")) : null,
          oldPrice: get(row, "old price") ? Number(get(row, "old price")) : null,
          stock: get(row, "stock") ? Number(get(row, "stock")) : null,
          variants: [],
          variantStock: {},
          available: get(row, "available").toLowerCase() !== "false",
          published: get(row, "published").toLowerCase() !== "false",
          featured: get(row, "featured").toLowerCase() === "true",
          description: "",
          specs: {},
          images: [],
        });
        imported += 1;
      }
      notify(isEn ? `${imported} products imported` : `تم استيراد ${imported} منتج`);
    } catch (error: any) {
      setErr(error?.message || "CSV import failed");
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div className="admin-section">
      {err && !editing && <p className="notice err" style={{ marginBottom: 14 }}>{err}</p>}
      <div className="admin-toolbar">
        <div className="table-acts" style={{ flex: 1 }}>
          <input
            type="search"
            placeholder={isEn ? "Search products..." : "ابحث في المنتجات..."}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="">{t("all")}</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>{trCat(c)}</option>
            ))}
          </select>
        </div>
        <div className="table-acts">
          <label className="btn ghost" style={{ cursor: "pointer" }}>
            <input type="file" accept=".csv,text/csv" onChange={handleImportCsv} style={{ display: "none" }} />
            <span>{isEn ? "Import CSV" : "استيراد CSV"}</span>
          </label>
          <button
            type="button"
            className="btn ghost"
            onClick={() => {
              downloadCsv(
                `products-${new Date().toISOString().slice(0, 10)}.csv`,
                ["ID", "Name (AR)", "Name (EN)", "Category", "Brand", "Price", "Old Price", "Stock", "Available", "Published", "Featured"],
                products.map((p) => [
                  p.id,
                  p.name,
                  p.nameEn || "",
                  p.category,
                  p.brand,
                  p.price ?? "",
                  p.oldPrice ?? "",
                  p.stock ?? "",
                  p.available,
                  p.published,
                  p.featured,
                ])
              );
              notify(isEn ? "Products exported" : "تم تصدير المنتجات");
            }}
            disabled={!products.length}
          >
            <IconDownload size={15} />
            <span>{t("export_csv")}</span>
          </button>
          <button
            className="btn"
            type="button"
            onClick={() => {
              setErr(null);
              setEditing(EMPTY_FORM(categories[0]?.slug ?? ""));
            }}
          >
            {isEn ? "+ New Product" : "+ منتج جديد"}
          </button>
        </div>
      </div>

      {editing && (
        <div className="admin-drawer-backdrop" role="dialog" aria-modal="true" onClick={() => !saving && setEditing(null)}>
          <form className="admin-drawer" onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()}>
            <div className="admin-drawer-head">
              <h3>{editing.id ? (isEn ? `Edit: ${editing.name}` : `تعديل: ${editing.name}`) : (isEn ? "Add New Product" : "إضافة منتج جديد")}</h3>
              <button type="button" className="icon" aria-label={t("close")} onClick={() => setEditing(null)}>
                <IconClose size={18} />
              </button>
            </div>
            <div className="admin-drawer-body">
              {err && <p className="notice err">{err}</p>}

              <div className="form-grid">
                <label>
                  <span>{isEn ? "Product Name (Arabic) *" : "اسم المنتج (عربي) *"}</span>
                  <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} required />
                </label>
                <label>
                  <span>{isEn ? "Product Name (English)" : "اسم المنتج (إنجليزي)"}</span>
                  <input value={editing.nameEn} onChange={(e) => setEditing({ ...editing, nameEn: e.target.value })} placeholder="English product name" />
                </label>
                <label>
                  <span>{isEn ? "Category" : "القسم"}</span>
                  <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                    <option value="">{isEn ? "Uncategorized" : "بدون قسم"}</option>
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>{trCat(c)}</option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>{isEn ? "Brand" : "العلامة التجارية"}</span>
                  <input
                    list="brand-options"
                    value={editing.brand}
                    onChange={(e) => setEditing({ ...editing, brand: e.target.value })}
                  />
                  <datalist id="brand-options">
                    {brands.map((b) => <option key={b.name} value={b.name} />)}
                  </datalist>
                </label>
                <label>
                  <span>{isEn ? `Price (${currency})` : `السعر الحالي (${currency})`}</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editing.price}
                    onChange={(e) => setEditing({ ...editing, price: e.target.value })}
                  />
                </label>
                <label>
                  <span>{isEn ? "Compare-at Price" : "السعر قبل الخصم (اختياري)"}</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editing.oldPrice}
                    onChange={(e) => setEditing({ ...editing, oldPrice: e.target.value })}
                  />
                </label>
                <label>
                  <span>{isEn ? "Stock Qty" : "الكمية في المخزون"}</span>
                  <input
                    type="number"
                    min="0"
                    value={editing.stock}
                    onChange={(e) => setEditing({ ...editing, stock: e.target.value })}
                  />
                </label>
              </div>

              <label>
                <span>{isEn ? "Variants (comma-separated)" : "خيارات / متغيرات المنتج (افصل بفاصلة)"}</span>
                <input
                  value={editing.variantsText}
                  onChange={(e) => setEditing({ ...editing, variantsText: e.target.value })}
                  placeholder="250 جم، 500 جم، 1 كجم"
                />
              </label>
              <label>
                <span>{isEn ? "Variant Stock (Variant:Quantity)" : "مخزون النكهات (النكهة:الكمية)"}</span>
                <input
                  value={editing.variantStockText}
                  onChange={(e) => setEditing({ ...editing, variantStockText: e.target.value })}
                  placeholder="تفاح:12، عنب:8"
                />
              </label>

              <div className="form-grid">
                <label>
                  <span>{isEn ? "Description (Arabic)" : "الوصف (عربي)"}</span>
                  <textarea rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
                </label>
                <label>
                  <span>{isEn ? "Description (English)" : "الوصف (إنجليزي)"}</span>
                  <textarea rows={3} value={editing.descriptionEn} onChange={(e) => setEditing({ ...editing, descriptionEn: e.target.value })} />
                </label>
              </div>

              <div className="checks-row">
                <label className="check-pill">
                  <input type="checkbox" checked={editing.published} onChange={(e) => setEditing({ ...editing, published: e.target.checked })} />
                  <span>{isEn ? "Published" : "منشور في المتجر"}</span>
                </label>
                <label className="check-pill">
                  <input type="checkbox" checked={editing.available} onChange={(e) => setEditing({ ...editing, available: e.target.checked })} />
                  <span>{isEn ? "In Stock" : "متوفر"}</span>
                </label>
                <label className="check-pill">
                  <input type="checkbox" checked={editing.featured} onChange={(e) => setEditing({ ...editing, featured: e.target.checked })} />
                  <span>{isEn ? "Featured" : "مميز (الأكثر طلبًا)"}</span>
                </label>
              </div>

              <div className="subbox">
                <h4>{isEn ? "Product Images" : "صور المنتج"}</h4>
                <div className="img-upload-row">
                  <label className="btn ghost upload-btn">
                    {uploading ? (isEn ? "Uploading..." : "جاري الرفع...") : (isEn ? "Upload Images" : "رفع صور من الجهاز")}
                    <input type="file" accept="image/*" multiple hidden onChange={handleFileUpload} disabled={uploading} />
                  </label>
                  <div className="url-add">
                    <input
                      type="url"
                      placeholder="https://..."
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                    />
                    <button type="button" className="btn ghost" onClick={addImageUrl}>{isEn ? "Add URL" : "إضافة رابط"}</button>
                  </div>
                </div>
                {editing.images.length > 0 && (
                  <div className="admin-imgs">
                    {editing.images.map((url, idx) => {
                      const variantList = editing.variantsText
                        .split(/[،,]/)
                        .map((v) => v.trim())
                        .filter(Boolean);
                      const assignedVariant =
                        variantList.find((v) => editing.variantImgs[v] === idx) ?? "";
                      return (
                        <div key={idx} className="admin-img-card">
                          <img src={url} alt="" />
                          <div className="admin-img-actions">
                            <button type="button" onClick={() => moveImage(idx, -1)} disabled={idx === 0}>→</button>
                            <button type="button" onClick={() => moveImage(idx, 1)} disabled={idx === editing.images.length - 1}>←</button>
                            <button type="button" className="danger" onClick={() => removeImage(idx)}>✕</button>
                          </div>
                          {variantList.length > 0 && (
                            <select
                              className="admin-img-variant"
                              aria-label={isEn ? "Link photo to flavor" : "ربط الصورة بنكهة"}
                              value={assignedVariant}
                              onChange={(e) => {
                                const picked = e.target.value;
                                const next = { ...editing.variantImgs };
                                for (const [k, vIdx] of Object.entries(next)) {
                                  if (vIdx === idx) delete next[k];
                                }
                                if (picked) next[picked] = idx;
                                setEditing({ ...editing, variantImgs: next });
                              }}
                            >
                              <option value="">{isEn ? "All / Default" : "صورة عامة"}</option>
                              {variantList.map((v) => (
                                <option key={v} value={v}>{v}</option>
                              ))}
                            </select>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="subbox">
                <div className="admin-form-head">
                  <h4>{isEn ? "Specifications" : "المواصفات"}</h4>
                  <div className="table-acts">
                    <button type="button" className="btn ghost" onClick={applyEshishaTemplate}>
                      {isEn ? "⚡ E-Shisha Template" : "⚡ قالب شيشة إلكترونية"}
                    </button>
                    <button
                      type="button"
                      className="btn ghost"
                      onClick={() => setEditing({ ...editing, specs: [...editing.specs, { k: "", v: "" }] })}
                    >
                      {isEn ? "+ Add Row" : "+ صف مواصفة"}
                    </button>
                  </div>
                </div>
                {editing.specs.map((row, idx) => (
                  <div key={idx} className="spec-edit-row">
                    <input
                      placeholder={isEn ? "Key" : "الخاصية"}
                      value={row.k}
                      onChange={(e) => {
                        const specs = editing.specs.map((s, i) => (i === idx ? { ...s, k: e.target.value } : s));
                        setEditing({ ...editing, specs });
                      }}
                    />
                    <input
                      placeholder={isEn ? "Value" : "القيمة"}
                      value={row.v}
                      onChange={(e) => {
                        const specs = editing.specs.map((s, i) => (i === idx ? { ...s, v: e.target.value } : s));
                        setEditing({ ...editing, specs });
                      }}
                    />
                    <button
                      type="button"
                      className="btn ghost"
                      onClick={() => setEditing({ ...editing, specs: editing.specs.filter((_, i) => i !== idx) })}
                    >
                      {isEn ? "Delete" : "حذف"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="admin-drawer-foot">
              <button type="button" className="btn ghost" onClick={() => setEditing(null)}>{t("cancel")}</button>
              <button className="btn" type="submit" disabled={saving || uploading}>
                {saving ? (isEn ? "Saving..." : "جاري الحفظ...") : (isEn ? "Save Product" : "حفظ المنتج")}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>{isEn ? "Image" : "الصورة"}</th>
              <th>{isEn ? "Product" : "المنتج"}</th>
              <th>{isEn ? "Category" : "القسم"}</th>
              <th>{isEn ? "Price / Stock" : "السعر / المخزون"}</th>
              <th>{isEn ? "Quick Toggle" : "تبديل سريع"}</th>
              <th>{isEn ? "Actions" : "إجراءات"}</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id}>
                <td>
                  <div className="mini-thumb">
                    {p.images[0] ? <img src={p.images[0]} alt="" /> : <CategoryArtwork category={p.category} size={30} />}
                  </div>
                </td>
                <td>
                  <strong>{prodName(p)}</strong>
                  {p.brand && <div className="muted-sm">{trText(p.brand)}</div>}
                </td>
                <td>{getCatLabel(p.category)}</td>
                <td>
                  {p.price !== null ? `${p.price} ${currency}` : (isEn ? "TBD" : "غير محدد")}
                  {p.oldPrice !== null && p.price !== null && p.oldPrice > p.price && (
                    <div className="muted-sm"><s>{p.oldPrice} {currency}</s></div>
                  )}
                  {p.stock !== null && <div className="muted-sm">{isEn ? "Stock" : "المخزون"}: {p.stock}</div>}
                </td>
                <td>
                  <div className="badges">
                    <button
                      type="button"
                      className={`badge btn-badge ${p.published ? "ok" : ""}`}
                      onClick={() => quickPatchProduct(p.id, { published: !p.published })}
                    >
                      {p.published ? (isEn ? "Published" : "منشور") : (isEn ? "Draft" : "مسودة")}
                    </button>
                    <button
                      type="button"
                      className={`badge btn-badge ${p.available ? "ok" : "warn"}`}
                      onClick={() => quickPatchProduct(p.id, { available: !p.available })}
                    >
                      {p.available ? (isEn ? "In Stock" : "متوفر") : (isEn ? "Out" : "نفذ")}
                    </button>
                    <button
                      type="button"
                      className={`badge btn-badge ${p.featured ? "accent" : ""}`}
                      onClick={() => quickPatchProduct(p.id, { featured: !p.featured })}
                    >
                      {p.featured ? (isEn ? "Featured" : "مميز") : (isEn ? "Normal" : "عادي")}
                    </button>
                  </div>
                </td>
                <td>
                  <div className="table-acts">
                    <button type="button" className="btn ghost" onClick={() => { setErr(null); setEditing(toForm(p)); }}>
                      {isEn ? "Edit" : "تعديل"}
                    </button>
                    <button type="button" className="btn ghost" onClick={() => handleDuplicate(p)}>
                      {isEn ? "Copy" : "نسخ"}
                    </button>
                    <button type="button" className="btn ghost danger-btn" onClick={() => handleDelete(p)}>
                      {isEn ? "Delete" : "حذف"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!filtered.length && (
              <tr>
                <td colSpan={6} style={{ textAlign: "center", color: "var(--muted)", padding: 24 }}>
                  {isEn ? "No matching products." : "لا توجد منتجات مطابقة."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <ConfirmDialog state={confirmState} onClose={() => setConfirmState(null)} />
    </div>
  );
}
