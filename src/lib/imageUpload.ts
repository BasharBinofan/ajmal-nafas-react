import { supabase } from "./supabase";

/** Compresses a local image file to a data URL for demo mode storage. */
function fileToCompressedDataUrl(file: File, maxDim = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("تعذر قراءة ملف الصورة."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("الملف المختار ليس صورة صالحة."));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("تعذر معالجة الصورة."));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/webp", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/** Uploads an image to Supabase Storage when configured, or returns a compressed Data URL in demo mode. */
export async function uploadSiteImage(file: File, folder = "products"): Promise<string> {
  const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
  if (!allowedTypes.has(file.type)) {
    throw new Error("نوع الصورة غير مسموح به.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("حجم الصورة يتجاوز 5 ميجابايت.");
  }
  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isPng = signature[0] === 0x89 && signature[1] === 0x50 && signature[2] === 0x4e && signature[3] === 0x47;
  const isJpeg = signature[0] === 0xff && signature[1] === 0xd8 && signature[2] === 0xff;
  const isGif = signature[0] === 0x47 && signature[1] === 0x49 && signature[2] === 0x46;
  const isWebp = String.fromCharCode(...signature.slice(0, 4)) === "RIFF"
    && String.fromCharCode(...signature.slice(8, 12)) === "WEBP";
  if (!isPng && !isJpeg && !isGif && !isWebp) {
    throw new Error("الملف المختار ليس صورة صالحة.");
  }
  if (!supabase) {
    return fileToCompressedDataUrl(file);
  }
  const ext = (file.name.split(".").pop() || "webp").replace(/[^a-zA-Z0-9]/g, "");
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from("product-images").upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) {
    throw new Error(`فشل رفع الصورة إلى Supabase Storage: ${error.message}`);
  }
  const { data } = supabase.storage.from("product-images").getPublicUrl(path);
  return data.publicUrl;
}
