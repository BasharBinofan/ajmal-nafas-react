import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { BackupPayload, useData } from "../../lib/data";
import { DEFAULT_SETTINGS } from "../../lib/defaults";
import { useI18n } from "../../lib/i18n";
import { uploadSiteImage } from "../../lib/imageUpload";
import { useStore } from "../../lib/store";
import { SiteSettings, ThemeName } from "../../lib/types";

type SettingsTab = "identity" | "seo" | "home" | "commerce" | "policies";

export default function SiteSettingsManager() {
  const { settings, saveSettings, exportBackup, importBackup } = useData();
  const { notify } = useStore();
  const { lang } = useI18n();
  const isEn = lang === "en";

  const [subTab, setSubTab] = useState<SettingsTab>("identity");
  const [form, setForm] = useState<SiteSettings>(settings);
  const [paymentInput, setPaymentInput] = useState(settings.paymentMethods.join("، "));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setForm(settings);
    setPaymentInput(settings.paymentMethods.join("، "));
  }, [settings]);

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>, target: "heroImage" | "logoUrl") => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErr(null);
    try {
      const url = await uploadSiteImage(file, "site");
      setForm((prev) => ({ ...prev, [target]: url }));
      notify(isEn ? "Image uploaded" : target === "logoUrl" ? "تم تحميل الشعار" : "تم تحميل صورة الواجهة");
    } catch (error: any) {
      setErr(error?.message || "Upload error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const methods = paymentInput
        .split(/[،,]/)
        .map((s) => s.trim())
        .filter(Boolean);
      await saveSettings({
        ...form,
        paymentMethods: methods.length ? methods : DEFAULT_SETTINGS.paymentMethods,
      });
      notify(isEn ? "Settings saved" : "تم حفظ إعدادات الموقع");
    } catch (error: any) {
      setErr(error?.message || "Save error");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const data = exportBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ajmal-nafas-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(isEn ? "Backup downloaded" : "تم تنزيل النسخة الاحتياطية");
  };

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as BackupPayload;
      await importBackup(parsed);
      notify(isEn ? "Backup imported" : "تم استيراد النسخة الاحتياطية بنجاح");
    } catch (error: any) {
      setErr(error?.message || "Invalid backup file");
    } finally {
      e.target.value = "";
    }
  };

  const updatePage = (key: keyof SiteSettings["pages"], field: "title" | "titleEn" | "body" | "bodyEn", val: string) => {
    setForm((prev) => ({
      ...prev,
      pages: {
        ...prev.pages,
        [key]: { ...prev.pages[key], [field]: val },
      },
    }));
  };

  const secEn = form.sectionTitlesEn ?? { categories: "", popular: "", newest: "", faq: "" };

  const tabs: { id: SettingsTab; label: string }[] = [
    { id: "identity", label: isEn ? "Brand & Theme" : "الهوية والمظهر" },
    { id: "seo", label: isEn ? "SEO & Social Preview" : "الظهور في البحث والمشاركة" },
    { id: "home", label: isEn ? "Home Sections & FAQ" : "الصفحة الرئيسية" },
    { id: "commerce", label: isEn ? "Shipping, Pay & Contact" : "الشحن والدفع والتواصل" },
    { id: "policies", label: isEn ? "Policies & Backup" : "السياسات والنسخ الاحتياطي" },
  ];

  return (
    <form className="form-stack" onSubmit={handleSubmit}>
      {err && <p className="notice err">{err}</p>}

      <div className="admin-form-head">
        <div className="admin-subtabs" role="tablist">
          {tabs.map((tb) => (
            <button
              key={tb.id}
              type="button"
              role="tab"
              aria-selected={subTab === tb.id}
              className={`tab-btn${subTab === tb.id ? " on" : ""}`}
              onClick={() => setSubTab(tb.id)}
            >
              {tb.label}
            </button>
          ))}
        </div>
        <button className="btn" type="submit" disabled={saving || uploading}>
          {saving ? (isEn ? "Saving..." : "جاري الحفظ...") : (isEn ? "Save All Settings" : "حفظ جميع التعديلات")}
        </button>
      </div>

      {subTab === "identity" && (
        <div className="panel form-stack">
          <h3>{isEn ? "Brand Identity, Logo & Theme" : "الهوية والشعار والمظهر"}</h3>
          <div className="form-grid">
            <label>
              <span>{isEn ? "Store Name (AR)" : "اسم المتجر (عربي)"}</span>
              <input value={form.storeName} onChange={(e) => setForm({ ...form, storeName: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Store Name (EN)" : "اسم المتجر (إنجليزي)"}</span>
              <input value={form.storeNameEn ?? ""} onChange={(e) => setForm({ ...form, storeNameEn: e.target.value })} placeholder="Ajmal Nafas" />
            </label>
            <label>
              <span>{isEn ? "Tagline (AR)" : "الوصف المختصر (عربي)"}</span>
              <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Tagline (EN)" : "الوصف المختصر (إنجليزي)"}</span>
              <input value={form.taglineEn ?? ""} onChange={(e) => setForm({ ...form, taglineEn: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Currency (AR)" : "العملة (عربي)"}</span>
              <input value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Currency (EN)" : "العملة (إنجليزي)"}</span>
              <input value={form.currencyEn ?? ""} onChange={(e) => setForm({ ...form, currencyEn: e.target.value })} placeholder="SAR" />
            </label>
            <label>
              <span>{isEn ? "Default Theme" : "ثيم الألوان الافتراضي"}</span>
              <select value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value as ThemeName })}>
                <option value="green">{isEn ? "Dark Green & Gold" : "أخضر داكن وذهبي"}</option>
                <option value="amber">{isEn ? "Dark Amber" : "عنبري داكن"}</option>
                <option value="light">{isEn ? "Light Cream" : "فاتح (كريمي)"}</option>
              </select>
            </label>
          </div>

          <div className="checks-row">
            <label className="check-pill">
              <input
                type="checkbox"
                checked={form.visitorThemeSwitch}
                onChange={(e) => setForm({ ...form, visitorThemeSwitch: e.target.checked })}
              />
              <span>{isEn ? "Allow visitors to switch theme" : "السماح للزائر بتبديل الثيم من الفوتر"}</span>
            </label>
            <label className="check-pill">
              <input
                type="checkbox"
                checked={form.whatsappFloatEnabled}
                onChange={(e) => setForm({ ...form, whatsappFloatEnabled: e.target.checked })}
              />
              <span>{isEn ? "Show floating WhatsApp button" : "إظهار زر واتساب العائم (عند توفر الرقم)"}</span>
            </label>
          </div>

          <div className="subbox">
            <h4>{isEn ? "Store Logo (Optional)" : "شعار المتجر (Logo — اختياري)"}</h4>
            <div className="img-upload-row">
              <label className="btn ghost upload-btn">
                {uploading ? (isEn ? "Uploading..." : "جاري الرفع...") : (isEn ? "Upload Logo" : "رفع صورة الشعار")}
                <input type="file" accept="image/*" hidden onChange={(e) => handleImageUpload(e, "logoUrl")} disabled={uploading} />
              </label>
              <input type="url" placeholder="https://..." value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} />
              {form.logoUrl && (
                <button type="button" className="btn ghost danger-btn" onClick={() => setForm({ ...form, logoUrl: "" })}>
                  {isEn ? "Remove" : "إزالة"}
                </button>
              )}
            </div>
            {form.logoUrl && <img src={form.logoUrl} alt="Logo" style={{ maxHeight: 48, objectFit: "contain", alignSelf: "flex-start" }} />}
          </div>

          <div className="subbox">
            <label className="check-pill" style={{ width: "fit-content" }}>
              <input
                type="checkbox"
                checked={form.customColorsEnabled}
                onChange={(e) => setForm({ ...form, customColorsEnabled: e.target.checked })}
              />
              <span>{isEn ? "Custom Color Palette" : "تخصيص الألوان يدويًا"}</span>
            </label>
            {form.customColorsEnabled && (
              <div className="form-grid">
                {(
                  [
                    ["bg", isEn ? "Background" : "لون الخلفية"],
                    ["surface", isEn ? "Surface" : "لون البطاقات"],
                    ["ink", isEn ? "Primary Text" : "لون النص الأساسي"],
                    ["muted", isEn ? "Muted Text" : "لون النص الثانوي"],
                    ["accent", isEn ? "Accent" : "لون التمييز (الأزرار)"],
                  ] as const
                ).map(([k, label]) => (
                  <label key={k}>
                    <span>{label}</span>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input
                        type="color"
                        value={form.customColors[k]}
                        onChange={(e) => setForm({ ...form, customColors: { ...form.customColors, [k]: e.target.value } })}
                        style={{ width: 52, height: 38, padding: 2 }}
                      />
                      <input
                        value={form.customColors[k]}
                        onChange={(e) => setForm({ ...form, customColors: { ...form.customColors, [k]: e.target.value } })}
                        style={{ flex: 1 }}
                      />
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="subbox">
            <label className="check-pill" style={{ width: "fit-content" }}>
              <input
                type="checkbox"
                checked={form.announcementEnabled}
                onChange={(e) => setForm({ ...form, announcementEnabled: e.target.checked })}
              />
              <span>{isEn ? "Top Announcement Bar" : "تفعيل شريط الإعلانات العلوي"}</span>
            </label>
            {form.announcementEnabled && (
              <div className="form-grid">
                <label>
                  <span>{isEn ? "Announcement Text (AR)" : "نص الإعلان (عربي)"}</span>
                  <input value={form.announcementText} onChange={(e) => setForm({ ...form, announcementText: e.target.value })} />
                </label>
                <label>
                  <span>{isEn ? "Announcement Text (EN)" : "نص الإعلان (إنجليزي)"}</span>
                  <input value={form.announcementTextEn ?? ""} onChange={(e) => setForm({ ...form, announcementTextEn: e.target.value })} />
                </label>
                <label>
                  <span>{isEn ? "Link (optional)" : "الرابط عند النقر (اختياري)"}</span>
                  <input value={form.announcementLink} onChange={(e) => setForm({ ...form, announcementLink: e.target.value })} />
                </label>
              </div>
            )}
          </div>

          <div className="subbox">
            <label className="check-pill" style={{ width: "fit-content" }}>
              <input
                type="checkbox"
                checked={form.ageGateEnabled}
                onChange={(e) => setForm({ ...form, ageGateEnabled: e.target.checked })}
              />
              <span>{isEn ? "Age Verification Gate (+18)" : "تفعيل نافذة تأكيد العمر (+18)"}</span>
            </label>
            {form.ageGateEnabled && (
              <div className="form-grid">
                <label>
                  <span>{isEn ? "Gate Title (AR)" : "عنوان النافذة (عربي)"}</span>
                  <input value={form.ageGateTitle} onChange={(e) => setForm({ ...form, ageGateTitle: e.target.value })} />
                </label>
                <label>
                  <span>{isEn ? "Gate Title (EN)" : "عنوان النافذة (إنجليزي)"}</span>
                  <input value={form.ageGateTitleEn ?? ""} onChange={(e) => setForm({ ...form, ageGateTitleEn: e.target.value })} />
                </label>
                <label>
                  <span>{isEn ? "Gate Message (AR)" : "النص الرئيسي (عربي)"}</span>
                  <input value={form.ageGateText} onChange={(e) => setForm({ ...form, ageGateText: e.target.value })} />
                </label>
                <label>
                  <span>{isEn ? "Gate Message (EN)" : "النص الرئيسي (إنجليزي)"}</span>
                  <input value={form.ageGateTextEn ?? ""} onChange={(e) => setForm({ ...form, ageGateTextEn: e.target.value })} />
                </label>
                <label>
                  <span>{isEn ? "Health Warning (AR)" : "نص التحذير الصحي (عربي)"}</span>
                  <input value={form.ageGateWarning} onChange={(e) => setForm({ ...form, ageGateWarning: e.target.value })} />
                </label>
                <label>
                  <span>{isEn ? "Health Warning (EN)" : "نص التحذير الصحي (إنجليزي)"}</span>
                  <input value={form.ageGateWarningEn ?? ""} onChange={(e) => setForm({ ...form, ageGateWarningEn: e.target.value })} />
                </label>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === "seo" && (
        <div className="panel form-stack">
          <h3>{isEn ? "Search & Social Preview" : "إعدادات محركات البحث ومشاركة الروابط"}</h3>
          <p className="muted-sm">
            {isEn
              ? "These details are used as the default title and description in browser tabs and link previews."
              : "تُستخدم هذه البيانات كعنوان ووصف افتراضيين في تبويب المتصفح ومعاينة روابط الموقع."}
          </p>
          <div className="form-grid">
            <label>
              <span>{isEn ? "SEO title" : "عنوان الموقع لمحركات البحث"}</span>
              <input
                maxLength={70}
                value={form.seoTitle ?? ""}
                onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
                placeholder={form.storeName}
              />
              <small className="muted-sm">{(form.seoTitle ?? "").length}/70</small>
            </label>
            <label>
              <span>{isEn ? "SEO description" : "وصف الموقع لمحركات البحث"}</span>
              <textarea
                rows={3}
                maxLength={180}
                value={form.seoDescription ?? ""}
                onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
                placeholder={form.tagline}
              />
              <small className="muted-sm">{(form.seoDescription ?? "").length}/180</small>
            </label>
            <label>
              <span>{isEn ? "Social share image URL" : "رابط صورة معاينة المشاركة"}</span>
              <input
                type="url"
                value={form.seoImage ?? ""}
                onChange={(e) => setForm({ ...form, seoImage: e.target.value })}
                placeholder="https://..."
              />
            </label>
          </div>
        </div>
      )}

      {subTab === "home" && (
        <div className="panel form-stack">
          <h3>{isEn ? "Home Sections & FAQ" : "التحكم بأقسام الصفحة الرئيسية والأسئلة الشائعة"}</h3>
          <div className="checks-row">
            {(
              [
                ["hero", isEn ? "Hero" : "قسم الواجهة (Hero)"],
                ["categories", isEn ? "Categories" : "الأقسام"],
                ["popular", isEn ? "Popular" : "الأكثر طلبًا"],
                ["newest", isEn ? "New Arrivals" : "وصل حديثًا"],
                ["trust", isEn ? "Trust Strip" : "شريط المزايا"],
                ["faq", isEn ? "FAQ" : "الأسئلة الشائعة"],
                ["about", isEn ? "About Us" : "من نحن"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="check-pill">
                <input
                  type="checkbox"
                  checked={form.sectionsVisible[key]}
                  onChange={(e) =>
                    setForm({ ...form, sectionsVisible: { ...form.sectionsVisible, [key]: e.target.checked } })
                  }
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <div className="form-grid">
            <label>
              <span>{isEn ? "Categories Heading (AR)" : "عنوان قسم الأقسام (عربي)"}</span>
              <input value={form.sectionTitles.categories} onChange={(e) => setForm({ ...form, sectionTitles: { ...form.sectionTitles, categories: e.target.value } })} />
            </label>
            <label>
              <span>{isEn ? "Categories Heading (EN)" : "عنوان قسم الأقسام (إنجليزي)"}</span>
              <input value={secEn.categories} onChange={(e) => setForm({ ...form, sectionTitlesEn: { ...secEn, categories: e.target.value } })} />
            </label>
            <label>
              <span>{isEn ? "Popular Heading (AR)" : "عنوان الأكثر طلبًا (عربي)"}</span>
              <input value={form.sectionTitles.popular} onChange={(e) => setForm({ ...form, sectionTitles: { ...form.sectionTitles, popular: e.target.value } })} />
            </label>
            <label>
              <span>{isEn ? "Popular Heading (EN)" : "عنوان الأكثر طلبًا (إنجليزي)"}</span>
              <input value={secEn.popular} onChange={(e) => setForm({ ...form, sectionTitlesEn: { ...secEn, popular: e.target.value } })} />
            </label>
            <label>
              <span>{isEn ? "Newest Heading (AR)" : "عنوان وصل حديثًا (عربي)"}</span>
              <input value={form.sectionTitles.newest} onChange={(e) => setForm({ ...form, sectionTitles: { ...form.sectionTitles, newest: e.target.value } })} />
            </label>
            <label>
              <span>{isEn ? "Newest Heading (EN)" : "عنوان وصل حديثًا (إنجليزي)"}</span>
              <input value={secEn.newest} onChange={(e) => setForm({ ...form, sectionTitlesEn: { ...secEn, newest: e.target.value } })} />
            </label>
            <label>
              <span>{isEn ? "FAQ Heading (AR)" : "عنوان الأسئلة الشائعة (عربي)"}</span>
              <input value={form.sectionTitles.faq} onChange={(e) => setForm({ ...form, sectionTitles: { ...form.sectionTitles, faq: e.target.value } })} />
            </label>
            <label>
              <span>{isEn ? "FAQ Heading (EN)" : "عنوان الأسئلة الشائعة (إنجليزي)"}</span>
              <input value={secEn.faq} onChange={(e) => setForm({ ...form, sectionTitlesEn: { ...secEn, faq: e.target.value } })} />
            </label>
          </div>

          <div className="form-grid">
            <label>
              <span>{isEn ? "Hero Badge (AR)" : "الشارة العلوية (عربي)"}</span>
              <input value={form.heroBadge} onChange={(e) => setForm({ ...form, heroBadge: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Hero Badge (EN)" : "الشارة العلوية (إنجليزي)"}</span>
              <input value={form.heroBadgeEn ?? ""} onChange={(e) => setForm({ ...form, heroBadgeEn: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Hero Title (AR)" : "العنوان الرئيسي (عربي)"}</span>
              <input value={form.heroTitle} onChange={(e) => setForm({ ...form, heroTitle: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Hero Title (EN)" : "العنوان الرئيسي (إنجليزي)"}</span>
              <input value={form.heroTitleEn ?? ""} onChange={(e) => setForm({ ...form, heroTitleEn: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Hero Button Text (AR)" : "نص زر التصفح (عربي)"}</span>
              <input value={form.heroCta} onChange={(e) => setForm({ ...form, heroCta: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Hero Button Text (EN)" : "نص زر التصفح (إنجليزي)"}</span>
              <input value={form.heroCtaEn ?? ""} onChange={(e) => setForm({ ...form, heroCtaEn: e.target.value })} />
            </label>
          </div>
          <div className="form-grid">
            <label>
              <span>{isEn ? "Hero Subtitle (AR)" : "الوصف تحت العنوان الرئيسي (عربي)"}</span>
              <textarea rows={2} value={form.heroSubtitle} onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Hero Subtitle (EN)" : "الوصف تحت العنوان الرئيسي (إنجليزي)"}</span>
              <textarea rows={2} value={form.heroSubtitleEn ?? ""} onChange={(e) => setForm({ ...form, heroSubtitleEn: e.target.value })} />
            </label>
          </div>

          <div className="subbox">
            <h4>{isEn ? "Hero Background Image (Optional)" : "صورة خلفية الواجهة الرئيسية (اختياري)"}</h4>
            <div className="img-upload-row">
              <label className="btn ghost upload-btn">
                {uploading ? (isEn ? "Uploading..." : "جاري الرفع...") : (isEn ? "Upload Image" : "رفع صورة للواجهة")}
                <input type="file" accept="image/*" hidden onChange={(e) => handleImageUpload(e, "heroImage")} disabled={uploading} />
              </label>
              <input type="url" placeholder="https://..." value={form.heroImage} onChange={(e) => setForm({ ...form, heroImage: e.target.value })} />
              {form.heroImage && (
                <button type="button" className="btn ghost danger-btn" onClick={() => setForm({ ...form, heroImage: "" })}>
                  {isEn ? "Remove" : "إزالة الصورة"}
                </button>
              )}
            </div>
            {form.heroImage && <img src={form.heroImage} alt="Hero" style={{ maxHeight: 140, borderRadius: 8, objectFit: "cover" }} />}
          </div>

          <div className="subbox">
            <h4>{isEn ? "Trust Cards (4)" : "مزايا المتجر (4 بطاقات)"}</h4>
            <div className="form-grid">
              {form.trustItems.map((item, idx) => (
                <div key={idx} className="subbox">
                  <input
                    placeholder={isEn ? "Title (AR)" : "العنوان (عربي)"}
                    value={item.title}
                    onChange={(e) => {
                      const trustItems = form.trustItems.map((t, i) => (i === idx ? { ...t, title: e.target.value } : t));
                      setForm({ ...form, trustItems });
                    }}
                  />
                  <input
                    placeholder={isEn ? "Title (EN)" : "العنوان (إنجليزي)"}
                    value={item.titleEn ?? ""}
                    onChange={(e) => {
                      const trustItems = form.trustItems.map((t, i) => (i === idx ? { ...t, titleEn: e.target.value } : t));
                      setForm({ ...form, trustItems });
                    }}
                  />
                  <input
                    placeholder={isEn ? "Description (AR)" : "الوصف (عربي)"}
                    value={item.desc}
                    onChange={(e) => {
                      const trustItems = form.trustItems.map((t, i) => (i === idx ? { ...t, desc: e.target.value } : t));
                      setForm({ ...form, trustItems });
                    }}
                  />
                  <input
                    placeholder={isEn ? "Description (EN)" : "الوصف (إنجليزي)"}
                    value={item.descEn ?? ""}
                    onChange={(e) => {
                      const trustItems = form.trustItems.map((t, i) => (i === idx ? { ...t, descEn: e.target.value } : t));
                      setForm({ ...form, trustItems });
                    }}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="subbox">
            <div className="admin-form-head">
              <h4>{isEn ? `FAQ Items (${form.faqs.length})` : `الأسئلة الشائعة (${form.faqs.length})`}</h4>
              <button type="button" className="btn ghost" onClick={() => setForm({ ...form, faqs: [...form.faqs, { q: "", qEn: "", a: "", aEn: "" }] })}>
                {isEn ? "+ Add Question" : "+ سؤال جديد"}
              </button>
            </div>
            {form.faqs.map((faq, idx) => (
              <div key={idx} className="subbox">
                <div className="admin-form-head">
                  <input
                    style={{ flex: 1 }}
                    placeholder={isEn ? "Question (AR)" : "السؤال (عربي)"}
                    value={faq.q}
                    onChange={(e) => {
                      const faqs = form.faqs.map((f, i) => (i === idx ? { ...f, q: e.target.value } : f));
                      setForm({ ...form, faqs });
                    }}
                  />
                  <input
                    style={{ flex: 1 }}
                    placeholder={isEn ? "Question (EN)" : "السؤال (إنجليزي)"}
                    value={faq.qEn ?? ""}
                    onChange={(e) => {
                      const faqs = form.faqs.map((f, i) => (i === idx ? { ...f, qEn: e.target.value } : f));
                      setForm({ ...form, faqs });
                    }}
                  />
                  <button
                    type="button"
                    className="btn ghost danger-btn"
                    onClick={() => setForm({ ...form, faqs: form.faqs.filter((_, i) => i !== idx) })}
                  >
                    {isEn ? "Delete" : "حذف"}
                  </button>
                </div>
                <div className="form-grid">
                  <textarea
                    rows={2}
                    placeholder={isEn ? "Answer (AR)" : "الإجابة (عربي)"}
                    value={faq.a}
                    onChange={(e) => {
                      const faqs = form.faqs.map((f, i) => (i === idx ? { ...f, a: e.target.value } : f));
                      setForm({ ...form, faqs });
                    }}
                  />
                  <textarea
                    rows={2}
                    placeholder={isEn ? "Answer (EN)" : "الإجابة (إنجليزي)"}
                    value={faq.aEn ?? ""}
                    onChange={(e) => {
                      const faqs = form.faqs.map((f, i) => (i === idx ? { ...f, aEn: e.target.value } : f));
                      setForm({ ...form, faqs });
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="form-grid">
            <label>
              <span>{isEn ? "About Title (AR)" : "عنوان من نحن (عربي)"}</span>
              <input value={form.aboutTitle} onChange={(e) => setForm({ ...form, aboutTitle: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "About Title (EN)" : "عنوان من نحن (إنجليزي)"}</span>
              <input value={form.aboutTitleEn ?? ""} onChange={(e) => setForm({ ...form, aboutTitleEn: e.target.value })} />
            </label>
          </div>
          <div className="form-grid">
            <label>
              <span>{isEn ? "About Text (AR)" : "نص من نحن (عربي)"}</span>
              <textarea rows={3} value={form.aboutText} onChange={(e) => setForm({ ...form, aboutText: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "About Text (EN)" : "نص من نحن (إنجليزي)"}</span>
              <textarea rows={3} value={form.aboutTextEn ?? ""} onChange={(e) => setForm({ ...form, aboutTextEn: e.target.value })} />
            </label>
          </div>
        </div>
      )}

      {subTab === "commerce" && (
        <div className="panel form-stack">
          <h3>{isEn ? "Shipping, Payment & Contact Info" : "الشحن وبوابة الدفع وبيانات التواصل"}</h3>
          <div className="checks-row">
            <label className="check-pill">
              <input
                type="checkbox"
                checked={form.onlinePaymentEnabled}
                onChange={(e) => setForm({ ...form, onlinePaymentEnabled: e.target.checked })}
              />
              <span>{isEn ? "Enable Online Card Payment (/checkout)" : "تفعيل الدفع الإلكتروني في صفحة إتمام الطلب (/checkout)"}</span>
            </label>
          </div>

          <div className="form-grid">
            <label>
              <span>{isEn ? "Online Payment Label (AR)" : "اسم خيار الدفع الإلكتروني (عربي)"}</span>
              <input value={form.onlinePaymentLabel} onChange={(e) => setForm({ ...form, onlinePaymentLabel: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Online Payment Label (EN)" : "اسم خيار الدفع الإلكتروني (إنجليزي)"}</span>
              <input value={form.onlinePaymentLabelEn ?? ""} onChange={(e) => setForm({ ...form, onlinePaymentLabelEn: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Shipping Fee" : "رسوم الشحن"}</span>
              <input type="number" min="0" value={form.shippingFee} onChange={(e) => setForm({ ...form, shippingFee: Number(e.target.value) || 0 })} />
            </label>
            <label>
              <span>{isEn ? "Free Shipping Over" : "شحن مجاني للطلبات فوق"}</span>
              <input type="number" min="0" value={form.freeShippingOver} onChange={(e) => setForm({ ...form, freeShippingOver: Number(e.target.value) || 0 })} />
            </label>
            <label>
              <span>{isEn ? "Payment Methods (comma-separated)" : "طرق الدفع الإضافية (افصل بفاصلة)"}</span>
              <input value={paymentInput} onChange={(e) => setPaymentInput(e.target.value)} />
            </label>
            <label>
              <span>{isEn ? "Store Latitude" : "خط عرض المتجر"}</span>
              <input type="number" step="0.000001" value={form.storeLatitude} onChange={(e) => setForm({ ...form, storeLatitude: Number(e.target.value) })} />
            </label>
            <label>
              <span>{isEn ? "Store Longitude" : "خط طول المتجر"}</span>
              <input type="number" step="0.000001" value={form.storeLongitude} onChange={(e) => setForm({ ...form, storeLongitude: Number(e.target.value) })} />
            </label>
            <label>
              <span>{isEn ? "4–8 PM capacity" : "سعة فترة 4–8 مساءً"}</span>
              <input type="number" min="0" value={form.deliveryWindowCapacity["4–8 مساءً"] ?? 20} onChange={(e) => setForm({ ...form, deliveryWindowCapacity: { ...form.deliveryWindowCapacity, "4–8 مساءً": Number(e.target.value) || 0 } })} />
            </label>
            <label>
              <span>{isEn ? "8–11 PM capacity" : "سعة فترة 8–11 مساءً"}</span>
              <input type="number" min="0" value={form.deliveryWindowCapacity["8–11 مساءً"] ?? 20} onChange={(e) => setForm({ ...form, deliveryWindowCapacity: { ...form.deliveryWindowCapacity, "8–11 مساءً": Number(e.target.value) || 0 } })} />
            </label>
            <label>
              <span>{isEn ? "VAT Rate (%)" : "نسبة الضريبة (%)"}</span>
              <input type="number" min="0" max="100" value={form.vatRate} onChange={(e) => setForm({ ...form, vatRate: Number(e.target.value) || 0 })} />
            </label>
            <label>
              <span>{isEn ? "Notification Webhook URL" : "رابط إشعارات الطلبات"}</span>
              <input value={form.notificationApiUrl ?? ""} onChange={(e) => setForm({ ...form, notificationApiUrl: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Notification Token" : "مفتاح الإشعارات"}</span>
              <input type="password" value={form.notificationToken ?? ""} onChange={(e) => setForm({ ...form, notificationToken: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "WhatsApp API URL" : "رابط API واتساب"}</span>
              <input value={form.whatsappApiUrl ?? ""} onChange={(e) => setForm({ ...form, whatsappApiUrl: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "WhatsApp API Token" : "مفتاح API واتساب"}</span>
              <input type="password" value={form.whatsappApiToken ?? ""} onChange={(e) => setForm({ ...form, whatsappApiToken: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "WhatsApp Business Number" : "رقم واتساب الأعمال"}</span>
              <input value={form.whatsappBusinessNumber ?? ""} onChange={(e) => setForm({ ...form, whatsappBusinessNumber: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Unpaid Order Expiry (minutes)" : "انتهاء الطلب غير المدفوع (دقيقة)"}</span>
              <input type="number" min="5" value={form.unpaidOrderExpireMinutes} onChange={(e) => setForm({ ...form, unpaidOrderExpireMinutes: Number(e.target.value) || 30 })} />
            </label>
            <label className="check-pill">
              <input type="checkbox" checked={form.allowGpsLocation} onChange={(e) => setForm({ ...form, allowGpsLocation: e.target.checked })} />
              <span>{isEn ? "Allow customer GPS location" : "السماح بتحديد موقع العميل"}</span>
            </label>
            <label className="check-pill">
              <input type="checkbox" checked={form.phoneOtpEnabled} onChange={(e) => setForm({ ...form, phoneOtpEnabled: e.target.checked })} />
              <span>{isEn ? "Require phone verification" : "طلب التحقق من الجوال"}</span>
            </label>
            <label className="check-pill">
              <input type="checkbox" checked={form.loyaltyEnabled} onChange={(e) => setForm({ ...form, loyaltyEnabled: e.target.checked })} />
              <span>{isEn ? "Enable loyalty points" : "تفعيل نقاط الولاء"}</span>
            </label>
            <label>
              <span>{isEn ? "Points per SAR" : "النقاط لكل ريال"}</span>
              <input type="number" min="0" step="0.1" value={form.loyaltyPointsPerSar} onChange={(e) => setForm({ ...form, loyaltyPointsPerSar: Number(e.target.value) || 0 })} />
            </label>
            <label>
              <span>{isEn ? "Telegram / Slack Webhook" : "رابط Telegram / Slack"}</span>
              <input value={form.slackWebhookUrl ?? ""} onChange={(e) => setForm({ ...form, slackWebhookUrl: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Google Sheets Webhook" : "رابط Google Sheets"}</span>
              <input value={form.sheetsWebhookUrl ?? ""} onChange={(e) => setForm({ ...form, sheetsWebhookUrl: e.target.value })} />
            </label>
          </div>

          <div className="form-grid">
            <label>
              <span>{isEn ? "WhatsApp (e.g. 9665xxxxxxxx)" : "رقم الواتساب (مثل 9665xxxxxxxx)"}</span>
              <input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Instagram" : "إنستغرام"}</span>
              <input value={form.instagram} onChange={(e) => setForm({ ...form, instagram: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Snapchat" : "سناب شات"}</span>
              <input value={form.snapchat} onChange={(e) => setForm({ ...form, snapchat: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Email" : "البريد الإلكتروني"}</span>
              <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Address / City" : "العنوان / المدينة"}</span>
              <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Footer Notice (AR)" : "نص حقوق الفوتر السفلي (عربي)"}</span>
              <input value={form.footerCopy} onChange={(e) => setForm({ ...form, footerCopy: e.target.value })} />
            </label>
            <label>
              <span>{isEn ? "Footer Notice (EN)" : "نص حقوق الفوتر السفلي (إنجليزي)"}</span>
              <input value={form.footerCopyEn ?? ""} onChange={(e) => setForm({ ...form, footerCopyEn: e.target.value })} />
            </label>
          </div>
        </div>
      )}

      {subTab === "policies" && (
        <div className="form-stack">
          <div className="panel form-stack">
            <h3>{isEn ? "Info & Policy Pages" : "الصفحات التعريفية والسياسات"}</h3>
            {(["shipping", "returns", "privacy", "terms"] as const).map((key) => (
              <div key={key} className="subbox">
                <div className="form-grid">
                  <label>
                    <span>{isEn ? "Page Title (AR)" : "عنوان الصفحة (عربي)"}</span>
                    <input value={form.pages[key].title} onChange={(e) => updatePage(key, "title", e.target.value)} />
                  </label>
                  <label>
                    <span>{isEn ? "Page Title (EN)" : "عنوان الصفحة (إنجليزي)"}</span>
                    <input value={form.pages[key].titleEn ?? ""} onChange={(e) => updatePage(key, "titleEn", e.target.value)} />
                  </label>
                </div>
                <div className="form-grid">
                  <label>
                    <span>{isEn ? "Content (AR)" : "المحتوى (عربي)"}</span>
                    <textarea rows={3} value={form.pages[key].body} onChange={(e) => updatePage(key, "body", e.target.value)} />
                  </label>
                  <label>
                    <span>{isEn ? "Content (EN)" : "المحتوى (إنجليزي)"}</span>
                    <textarea rows={3} value={form.pages[key].bodyEn ?? ""} onChange={(e) => updatePage(key, "bodyEn", e.target.value)} />
                  </label>
                </div>
              </div>
            ))}
          </div>

          <div className="panel form-stack">
            <h3>{isEn ? "Backup & Restore (JSON)" : "النسخ الاحتياطي ونقل البيانات (JSON)"}</h3>
            <div className="table-acts">
              <button type="button" className="btn ghost" onClick={handleExport}>{isEn ? "Export Backup" : "تصدير نسخة احتياطية"}</button>
              <label className="btn ghost upload-btn">
                {isEn ? "Import Backup" : "استيراد نسخة احتياطية"}
                <input type="file" accept="application/json" hidden onChange={handleImport} />
              </label>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
