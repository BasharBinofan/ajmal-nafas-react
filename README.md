# أجمل نفس (React + Vite + Supabase + نظام إدارة متكامل)

## التشغيل المحلي
1. `npm install`
2. `npm run dev` (يعمل مباشرة ببيانات تجريبية محفوظة في المتصفح مع لوحة تحكم كاملة عبر `/admin`)

## ربط قاعدة البيانات (Supabase)
1. أنشئ مشروعًا في [supabase.com](https://supabase.com).
2. افتح **SQL Editor** وشغّل محتوى الملف `database/schema.sql`.
3. انسخ `.env.example` إلى `.env` وضع:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. أنشئ حسابًا من صفحة `/account` ثم غيّر حقل `role` إلى `admin` في جدول `profiles` لتفعيل صلاحيات الإدارة.

## ربط بوابة الدفع الإلكتروني (Moyasar أو Tap)
1. ضع `VITE_PAYMENT_PROVIDER=moyasar` (أو `tap`) ومفتاح `VITE_MOYASAR_PUBLISHABLE_KEY` (عند استخدام Moyasar) في `.env`.
2. انشر دوال الدفع السحابية في `supabase/functions`:
   ```bash
   supabase secrets set SITE_URL=https://your-domain.com
   supabase secrets set MOYASAR_SECRET_KEY=sk_live_xxx
   # أو لبوابة Tap:
   # supabase secrets set TAP_SECRET_KEY=sk_live_xxx
   supabase functions deploy create-payment
   supabase functions deploy verify-payment
   ```
3. عند الدفع في `/checkout`، يتحقق الخادم (`place_order` + `create-payment` + `verify-payment`) من الأسعار والمخزون والمبلغ وحالة الدفع ويحدّث الطلب تلقائيًا.

## النشر (Vercel / Netlify / Cloudflare Pages)
- المشروع مجهّز بملفات `vercel.json` و`netlify.toml` و`public/_redirects` لدعم مسارات React Router تلقائيًا.
- أمر البناء: `npm run build` ومجلد الإخراج: `dist`.
