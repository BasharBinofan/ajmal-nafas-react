import { ChangeEvent, FormEvent, useState } from "react";
import { useData } from "../../lib/data";
import { useI18n } from "../../lib/i18n";
import { uploadSiteImage } from "../../lib/imageUpload";
import { useStore } from "../../lib/store";
import { Category } from "../../lib/types";
import ConfirmDialog, { ConfirmState } from "../ConfirmDialog";
import { CategoryArtwork } from "../Icons";

export default function CatalogManager() {
  const { categories, brands, saveCategory, deleteCategory, saveBrand, deleteBrand } = useData();
  const { notify } = useStore();
  const { lang, catName, trText } = useI18n();
  const isEn = lang === "en";

  const [catForm, setCatForm] = useState<Category>({
    slug: "",
    name: "",
    nameEn: "",
    icon: "",
    image: "",
    sort_order: categories.length + 1,
  });
  const [editingCatId, setEditingCatId] = useState<string | undefined>(undefined);
  const [brandName, setBrandName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [catErr, setCatErr] = useState<string | null>(null);
  const [brandErr, setBrandErr] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);

  const handleCatImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setCatErr(null);
    try {
      const url = await uploadSiteImage(file, "categories");
      setCatForm((prev) => ({ ...prev, image: url }));
      notify(isEn ? "Category image uploaded" : "تم تحميل صورة القسم");
    } catch (err: any) {
      setCatErr(err?.message || "Error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleCatSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!catForm.name.trim() || !catForm.slug.trim()) return;
    setCatErr(null);
    try {
      await saveCategory({
        id: editingCatId,
        slug: catForm.slug.trim().toLowerCase().replace(/\s+/g, "-"),
        name: catForm.name.trim(),
        nameEn: catForm.nameEn?.trim() || undefined,
        icon: catForm.icon?.trim() || undefined,
        image: catForm.image?.trim() || "",
        sort_order: Number(catForm.sort_order) || 0,
      });
      notify(isEn ? "Category saved" : editingCatId ? "تم تحديث القسم" : "تمت إضافة القسم");
      setCatForm({ slug: "", name: "", nameEn: "", icon: "", image: "", sort_order: categories.length + 1 });
      setEditingCatId(undefined);
    } catch (err: any) {
      setCatErr(err?.message || "Error");
    }
  };

  const handleBrandSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!brandName.trim()) return;
    setBrandErr(null);
    try {
      await saveBrand({ name: brandName.trim() });
      notify(isEn ? "Brand added" : "تمت إضافة العلامة التجارية");
      setBrandName("");
    } catch (err: any) {
      setBrandErr(err?.message || "Error");
    }
  };

  return (
    <div className="two-col">
      <div className="panel form-stack">
        <h3>{isEn ? `Categories (${categories.length})` : `الأقسام (${categories.length})`}</h3>
        {catErr && <p className="notice err">{catErr}</p>}
        <form className="form-stack" onSubmit={handleCatSubmit}>
          <div className="form-grid">
            <label>
              <span>{isEn ? "Name (Arabic) *" : "اسم القسم (عربي) *"}</span>
              <input value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} required />
            </label>
            <label>
              <span>{isEn ? "Name (English)" : "اسم القسم (إنجليزي)"}</span>
              <input value={catForm.nameEn ?? ""} onChange={(e) => setCatForm({ ...catForm, nameEn: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Slug *" : "المعرف (Slug) *"}</span>
              <input
                value={catForm.slug}
                onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
                placeholder="accessories"
                disabled={Boolean(editingCatId)}
                required
              />
            </label>
            <label>
              <span>{isEn ? "Icon / Letter" : "رمز/حرف القسم"}</span>
              <input value={catForm.icon ?? ""} onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })} maxLength={3} />
            </label>
            <label>
              <span>{isEn ? "Sort Order" : "الترتيب"}</span>
              <input type="number" value={catForm.sort_order ?? 0} onChange={(e) => setCatForm({ ...catForm, sort_order: Number(e.target.value) })} />
            </label>
          </div>
          <div className="subbox">
            <span className="muted-sm">{isEn ? "Category Image (optional)" : "صورة القسم (اختياري)"}</span>
            <div className="img-upload-row">
              <label className="btn ghost upload-btn">
                {uploading ? (isEn ? "Uploading..." : "جاري الرفع...") : (isEn ? "Upload Image" : "رفع صورة")}
                <input type="file" accept="image/*" hidden onChange={handleCatImageUpload} disabled={uploading} />
              </label>
              <input type="url" placeholder="https://..." value={catForm.image ?? ""} onChange={(e) => setCatForm({ ...catForm, image: e.target.value })} />
              {catForm.image && (
                <button type="button" className="btn ghost danger-btn" onClick={() => setCatForm({ ...catForm, image: "" })}>
                  {isEn ? "Remove" : "إزالة"}
                </button>
              )}
            </div>
          </div>
          <div className="row" style={{ justifyContent: "flex-start" }}>
            <button className="btn" type="submit" disabled={uploading}>
              {editingCatId ? (isEn ? "Save Changes" : "حفظ التعديل") : (isEn ? "Add Category" : "إضافة قسم")}
            </button>
            {editingCatId && (
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setEditingCatId(undefined);
                  setCatForm({ slug: "", name: "", nameEn: "", icon: "", image: "", sort_order: categories.length + 1 });
                }}
              >
                {isEn ? "Cancel" : "إلغاء"}
              </button>
            )}
          </div>
        </form>

        <ul className="simple-list">
          {categories.map((c) => (
            <li key={c.slug}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                {c.image ? (
                  <img src={c.image} alt="" style={{ width: 36, height: 36, borderRadius: 8, objectFit: "cover" }} />
                ) : (
                  <div className="mini-thumb" style={{ width: 36, height: 36 }}>
                    <CategoryArtwork category={c.slug} size={24} />
                  </div>
                )}
                <div>
                  <strong>{catName(c)}</strong> <small className="muted-sm">({c.slug})</small>
                </div>
              </div>
              <div className="table-acts">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => {
                    setEditingCatId(c.id ?? c.slug);
                    setCatForm({ ...c });
                  }}
                >
                  {isEn ? "Edit" : "تعديل"}
                </button>
                <button
                  type="button"
                  className="btn ghost danger-btn"
                  onClick={() =>
                    setConfirmState({
                      title: isEn ? "Delete Category" : "حذف القسم",
                      message: isEn ? `Delete "${catName(c)}"?` : `حذف قسم "${c.name}"؟`,
                      confirmLabel: isEn ? "Delete" : "حذف",
                      danger: true,
                      onConfirm: async () => {
                        await deleteCategory(c.slug);
                        notify(isEn ? "Category deleted" : "تم حذف القسم");
                      },
                    })
                  }
                >
                  {isEn ? "Delete" : "حذف"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="panel form-stack">
        <h3>{isEn ? `Brands (${brands.length})` : `العلامات التجارية (${brands.length})`}</h3>
        {brandErr && <p className="notice err">{brandErr}</p>}
        <form className="url-add" onSubmit={handleBrandSubmit}>
          <input value={brandName} onChange={(e) => setBrandName(e.target.value)} placeholder={isEn ? "New brand name..." : "اسم العلامة الجديدة..."} required />
          <button className="btn" type="submit">{isEn ? "Add" : "إضافة"}</button>
        </form>
        <ul className="simple-list">
          {brands.map((b) => (
            <li key={b.name}>
              <strong>{trText(b.name)}</strong>
              <button
                type="button"
                className="btn ghost danger-btn"
                onClick={() =>
                  setConfirmState({
                    title: isEn ? "Delete Brand" : "حذف العلامة التجارية",
                    message: isEn ? `Delete "${trText(b.name)}"?` : `حذف "${b.name}"؟`,
                    confirmLabel: isEn ? "Delete" : "حذف",
                    danger: true,
                    onConfirm: async () => {
                      await deleteBrand(b.name);
                      notify(isEn ? "Brand deleted" : "تم حذف العلامة");
                    },
                  })
                }
              >
                {isEn ? "Delete" : "حذف"}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <ConfirmDialog state={confirmState} onClose={() => setConfirmState(null)} />
    </div>
  );
}
