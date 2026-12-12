-- أجمل نفس | مخطط قاعدة البيانات (Supabase / PostgreSQL)
-- شغّله من Supabase > SQL Editor

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role text not null default 'customer' check (role in ('customer','admin','content_manager','support')),
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  name_en text,
  icon text,
  image_url text,
  sort_order int not null default 0
);

create table if not exists public.brands (
  id uuid primary key default gen_random_uuid(),
  name text unique not null
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_en text,
  description text,
  description_en text,
  category_id uuid references public.categories(id) on delete set null,
  brand_id uuid references public.brands(id) on delete set null,
  price numeric(10,2),                     -- null = السعر غير محدد
  old_price numeric(10,2),                 -- السعر قبل الخصم (اختياري)
  stock int,                               -- null = غير محدد بالعدد
  variants jsonb not null default '[]',    -- خيارات المنتج (نكهات/أوزان/أحجام)
  variant_stock jsonb not null default '{}',
  available boolean not null default true,
  published boolean not null default false,
  featured boolean not null default false,
  specs jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  sort_order int not null default 0
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  author_name text not null,
  rating int not null check (rating between 1 and 5),
  comment text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  primary key (user_id, product_id)
);

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  type text not null default 'percent' check (type in ('percent','fixed')),
  value numeric(10,2) not null default 0,
  min_order numeric(10,2) not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.coupons add column if not exists expires_at timestamptz;
alter table public.coupons add column if not exists max_uses int;
alter table public.coupons add column if not exists used_count int not null default 0;
alter table public.coupons add column if not exists once_per_phone boolean not null default false;

alter table public.reviews add column if not exists approved boolean not null default false;
alter table public.products add column if not exists variant_stock jsonb not null default '{}';

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  message text not null,
  status text not null default 'new' check (status in ('new','read','archived')),
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  phone text not null,
  city text,
  address text,
  notes text,
  payment_method text,
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','paid','failed','refunded')),
  payment_ref text,
  coupon_code text,
  shipping_fee numeric(10,2) not null default 0,
  discount numeric(10,2) not null default 0,
  items jsonb not null default '[]',
  total numeric(10,2) not null default 0,
  status text not null default 'new' check (status in ('new','processing','completed','cancelled')),
  created_at timestamptz not null default now()
);

alter table public.orders add column if not exists neighborhood text;
alter table public.orders add column if not exists delivery_distance_km numeric(10,2);
alter table public.orders add column if not exists delivery_tier text;
alter table public.orders add column if not exists delivery_window text;
alter table public.orders add column if not exists delivery_slot text;
alter table public.orders add column if not exists latitude numeric(10,7);
alter table public.orders add column if not exists longitude numeric(10,7);

create table if not exists public.coupon_usages (
  id bigint generated always as identity primary key,
  coupon_id uuid not null references public.coupons(id) on delete cascade,
  phone text not null,
  order_id uuid references public.orders(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (coupon_id, phone)
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create or replace function public.sanitize_public_settings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.value := new.value
    - 'notificationToken'
    - 'whatsappApiToken'
    - 'slackWebhookUrl'
    - 'sheetsWebhookUrl'
    - 'notificationApiUrl'
    - 'whatsappApiUrl';
  return new;
end;
$$;

drop trigger if exists trg_sanitize_public_settings on public.site_settings;
create trigger trg_sanitize_public_settings
before insert or update on public.site_settings
for each row execute function public.sanitize_public_settings();

-- إزالة الأسرار الحالية المخزنة قبل اعتماد فصل الأسرار
update public.site_settings
set value = value
  - 'notificationToken'
  - 'whatsappApiToken'
  - 'slackWebhookUrl'
  - 'sheetsWebhookUrl'
  - 'notificationApiUrl'
  - 'whatsappApiUrl';

create table if not exists public.activity_logs (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users(id),
  action text not null,
  details jsonb,
  created_at timestamptz not null default now()
);

-- الأسرار خارج JSON العام وخارجة عن واجهات Supabase العامة
create table if not exists public.integration_secrets (
  key text primary key,
  value jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists public.otp_challenges (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.rate_limits (
  key text primary key,
  count int not null default 0,
  window_start timestamptz not null default now()
);

create or replace function public.consume_rate_limit(p_key text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
  v_start timestamptz;
begin
  select count, window_start into v_count, v_start
  from public.rate_limits where key = p_key for update;
  if not found or v_start < now() - make_interval(secs => greatest(1, p_window_seconds)) then
    insert into public.rate_limits(key,count,window_start)
    values(p_key,1,now())
    on conflict(key) do update set count=1, window_start=now();
    return true;
  end if;
  if v_count >= greatest(1,p_limit) then
    return false;
  end if;
  update public.rate_limits set count=count+1 where key=p_key;
  return true;
end;
$$;

-- إنشاء ملف تعريف تلقائيًا عند تسجيل مستخدم جديد
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name) values (new.id, new.raw_user_meta_data->>'full_name');
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin','content_manager'));
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_support_or_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role in ('admin','content_manager','support'));
$$;

-- تتبع الطلب للعميل برقم الطلب وآخر 4 أرقام من الجوال بأمان
drop function if exists public.track_order(uuid, text);
create or replace function public.track_order(p_order_id uuid, p_phone_last4 text)
returns table (
  id uuid,
  customer_name text,
  status text,
  payment_status text,
  total numeric,
  items jsonb,
  neighborhood text,
  delivery_distance_km numeric,
  delivery_tier text,
  delivery_window text,
  delivery_slot text,
  latitude numeric,
  longitude numeric,
  created_at timestamptz
)
language sql stable security definer set search_path = public as $$
  select o.id, o.customer_name, o.status, o.payment_status, o.total, o.items,
         o.neighborhood, o.delivery_distance_km, o.delivery_tier, o.delivery_window,
         o.delivery_slot, o.latitude, o.longitude, o.created_at
  from public.orders o
  where o.id = p_order_id
    and right(regexp_replace(o.phone, '\D', '', 'g'), 4) = right(regexp_replace(p_phone_last4, '\D', '', 'g'), 4);
$$;

-- إنشاء الطلب من الخادم مع التحقق من الأسعار والكوبون وخصم المخزون ذريًا
create or replace function public.place_order(
  p_customer_name text,
  p_phone text,
  p_city text default '',
  p_address text default '',
  p_notes text default '',
  p_payment_method text default null,
  p_coupon_code text default null,
  p_items jsonb default '[]'::jsonb,
  p_neighborhood text default null,
  p_delivery_slot text default null,
  p_latitude numeric default null,
  p_longitude numeric default null
) returns public.orders
language plpgsql security definer set search_path = public as $$
declare
  v_elem jsonb;
  v_prod public.products%rowtype;
  v_req record;
  v_subtotal numeric(10,2) := 0;
  v_discount numeric(10,2) := 0;
  v_shipping numeric(10,2) := 0;
  v_total numeric(10,2) := 0;
  v_items jsonb := '[]'::jsonb;
  v_coupon public.coupons%rowtype;
  v_coupon_applied text := null;
  v_settings jsonb;
  v_ship_fee numeric(10,2) := 25;
  v_free_over numeric(10,2) := 200;
  v_order public.orders%rowtype;
  v_qty int;
  v_neighborhood jsonb;
  v_store_lat numeric;
  v_store_lng numeric;
  v_neighborhood_lat numeric;
  v_neighborhood_lng numeric;
  v_distance numeric(10,2) := 0;
  v_tier text;
  v_window text;
begin
  if char_length(trim(p_customer_name)) < 2 or char_length(trim(p_customer_name)) > 120 then
    raise exception 'Invalid customer name';
  end if;
  if char_length(regexp_replace(p_phone, '\D', '', 'g')) not between 9 and 15 then
    raise exception 'Invalid phone number';
  end if;
  if char_length(coalesce(p_address, '')) > 500 or char_length(coalesce(p_notes, '')) > 1000 then
    raise exception 'Invalid delivery details';
  end if;
  if p_items is null or jsonb_array_length(p_items) > 100 then
    raise exception 'Invalid cart';
  end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_items, '[]'::jsonb)) = 0 then
    raise exception 'Cart is empty';
  end if;

  -- فحص وخصم المخزون مجمّعًا حسب المنتج لمنع تجاوز المخزون عبر الخيارات المتعددة
  for v_req in
    select (elem->>'id')::uuid as product_id, sum(greatest(1, coalesce((elem->>'qty')::int, 1))) as total_qty
    from jsonb_array_elements(p_items) as elem
    group by (elem->>'id')::uuid
  loop
    select * into v_prod from public.products where id = v_req.product_id for update;
    if not found or not v_prod.published or not v_prod.available then
      raise exception 'Product % is not available', coalesce(v_prod.name, v_req.product_id::text);
    end if;
    if v_prod.stock is not null and v_prod.stock < v_req.total_qty then
      raise exception 'Insufficient stock for % (available: %)', v_prod.name, v_prod.stock;
    end if;
    if v_prod.stock is not null then
      update public.products
      set stock = greatest(0, stock - v_req.total_qty),
          available = case when stock - v_req.total_qty <= 0 then false else available end
      where id = v_prod.id;
    end if;
  end loop;

  -- بناء قائمة العناصر بالأسعار الحقيقية من قاعدة البيانات
  for v_elem in select * from jsonb_array_elements(p_items)
  loop
    select * into v_prod from public.products where id = (v_elem->>'id')::uuid;
    v_qty := greatest(1, coalesce((v_elem->>'qty')::int, 1));
    v_subtotal := v_subtotal + coalesce(v_prod.price, 0) * v_qty;
    v_items := v_items || jsonb_build_object(
      'id', v_prod.id::text,
      'name', coalesce(nullif(v_elem->>'name', ''), v_prod.name),
      'variant', v_elem->>'variant',
      'price', v_prod.price,
      'qty', v_qty
    );
  end loop;

  -- التحقق من كود الخصم من الخادم
  if nullif(trim(coalesce(p_coupon_code, '')), '') is not null then
    select * into v_coupon
    from public.coupons
    where upper(code) = upper(trim(p_coupon_code))
      and active = true
      and (expires_at is null or expires_at > now())
      and (max_uses is null or used_count < max_uses)
    limit 1;

    if found
      and v_subtotal >= v_coupon.min_order
      and (
        not v_coupon.once_per_phone
        or not exists (
          select 1 from public.coupon_usages cu
          where cu.coupon_id = v_coupon.id
            and cu.phone = regexp_replace(p_phone, '\D', '', 'g')
        )
      )
    then
      v_coupon_applied := v_coupon.code;
      if v_coupon.type = 'percent' then
        v_discount := round((v_subtotal * least(100, greatest(0, v_coupon.value))) / 100.0);
      else
        v_discount := least(v_subtotal, greatest(0, v_coupon.value));
      end if;
    end if;
  end if;

  -- احتساب شريحة التوصيل داخل الرياض من الحي والدبوس
  select value into v_settings from public.site_settings where key = 'main';
  if v_settings is not null then
    v_store_lat := coalesce((v_settings->>'storeLatitude')::numeric, 24.7136);
    v_store_lng := coalesce((v_settings->>'storeLongitude')::numeric, 46.6753);
    select n into v_neighborhood
    from jsonb_array_elements(coalesce(v_settings->'neighborhoods', '[]'::jsonb)) n
    where n->>'id' = p_neighborhood
       or n->>'name' = p_neighborhood
    limit 1;
  end if;

  if v_neighborhood is null then
    raise exception 'Delivery within Riyadh only';
  end if;
  v_neighborhood_lat := coalesce((v_neighborhood->>'latitude')::numeric, 0);
  v_neighborhood_lng := coalesce((v_neighborhood->>'longitude')::numeric, 0);
  v_distance := round(
    (
      6371 * 2 * asin(
        sqrt(
          power(sin(radians(v_neighborhood_lat - v_store_lat) / 2), 2)
          + cos(radians(v_store_lat)) * cos(radians(v_neighborhood_lat))
            * power(sin(radians(v_neighborhood_lng - v_store_lng) / 2), 2)
        )
      )
    )::numeric,
    2
  );
  if v_distance > 25 then
    raise exception 'Delivery within Riyadh only';
  end if;

  if v_distance <= 7 then
    v_tier := 'near';
    v_window := '4–8 مساءً';
    v_shipping := case when v_subtotal - v_discount >= 200 then 0 else 12 end;
  elsif v_distance <= 15 then
    v_tier := 'medium';
    v_window := '4–8 مساءً / 8–11 مساءً';
    v_shipping := case when v_subtotal - v_discount >= 250 then 0 else 20 end;
  else
    v_tier := 'far';
    v_window := '8–11 مساءً';
    v_shipping := case when v_subtotal - v_discount >= 350 then 0 else 30 end;
  end if;

  v_total := greatest(0, v_subtotal - v_discount + v_shipping);

  insert into public.orders (
    user_id, customer_name, phone, city, address, notes,
    payment_method, payment_status, coupon_code, shipping_fee, discount, items, total,
    neighborhood, delivery_distance_km, delivery_tier, delivery_window,
    delivery_slot, latitude, longitude
  ) values (
    auth.uid(), trim(p_customer_name), trim(p_phone), coalesce(p_city, ''), coalesce(p_address, ''), coalesce(p_notes, ''),
    p_payment_method, 'unpaid', v_coupon_applied, v_shipping, v_discount, v_items, v_total,
    p_neighborhood, v_distance, v_tier, v_window,
    p_delivery_slot, p_latitude, p_longitude
  )
  returning * into v_order;

  if v_coupon.id is not null then
    update public.coupons
    set used_count = used_count + 1
    where id = v_coupon.id;
    if v_coupon.once_per_phone then
      insert into public.coupon_usages (coupon_id, phone, order_id)
      values (v_coupon.id, regexp_replace(p_phone, '\D', '', 'g'), v_order.id)
      on conflict do nothing;
    end if;
  end if;

  return v_order;
end $$;

grant execute on function public.place_order(text, text, text, text, text, text, text, jsonb, text, text, numeric, numeric) to anon, authenticated;

-- الطلبات لا تُنشأ إلا عبر دالة place_order من الخادم
revoke insert on table public.orders from anon, authenticated;

-- خصم مخزون النكهات ذرياً عند إنشاء الطلب وإعادة مخزونها عند الإلغاء
create or replace function public.handle_order_variant_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_pid uuid;
  v_variant text;
  v_qty int;
  v_variant_stock jsonb;
  v_available int;
  v_direction int := 0;
begin
  if tg_op = 'INSERT' then
    v_direction := -1;
  elsif tg_op = 'UPDATE'
    and old.status is distinct from 'cancelled'
    and new.status = 'cancelled' then
    v_direction := 1;
  elsif tg_op = 'UPDATE'
    and old.status = 'cancelled'
    and new.status is distinct from 'cancelled' then
    v_direction := -1;
  else
    return coalesce(new, old);
  end if;

  for v_item in
    select * from jsonb_array_elements(coalesce(new.items, '[]'::jsonb))
  loop
    v_variant := nullif(trim(coalesce(v_item->>'variant', '')), '');

    if coalesce(v_item->>'id', '') ~*
      '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      and v_variant is not null then
      v_pid := (v_item->>'id')::uuid;
      v_qty := greatest(1, coalesce((v_item->>'qty')::int, 1));

      select variant_stock
      into v_variant_stock
      from public.products
      where id = v_pid
      for update;

      if v_variant_stock is not null
        and jsonb_typeof(v_variant_stock) = 'object'
        and v_variant_stock ? v_variant then
        v_available := (v_variant_stock->>v_variant)::int;

        if v_direction = -1 and v_available < v_qty then
          raise exception
            'Insufficient variant stock for % - % (available: %)',
            v_pid, v_variant, v_available;
        end if;

        update public.products
        set variant_stock = jsonb_set(
          variant_stock,
          array[v_variant],
          to_jsonb(greatest(0, v_available + (v_direction * v_qty))),
          true
        )
        where id = v_pid;
      end if;
    end if;
  end loop;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_order_variant_stock_insert on public.orders;
create trigger trg_order_variant_stock_insert
after insert on public.orders
for each row
execute function public.handle_order_variant_stock();

drop trigger if exists trg_order_variant_stock_status on public.orders;
create trigger trg_order_variant_stock_status
after update of status on public.orders
for each row
execute function public.handle_order_variant_stock();

create or replace function public.expire_unpaid_orders(p_minutes int default 30)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int;
begin
  update public.orders
  set status = 'cancelled',
      payment_status = 'failed'
  where payment_status = 'unpaid'
    and payment_method like '%إلكتروني%'
    and created_at < now() - make_interval(mins => greatest(5, p_minutes));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke execute on function public.expire_unpaid_orders(int) from anon, authenticated;
grant execute on function public.expire_unpaid_orders(int) to service_role;

-- إرجاع المخزون تلقائيًا عند إلغاء الطلب أو إعادة خصمه عند إعادة التفعيل
create or replace function public.handle_order_status_stock() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_dir int := 0;
  v_item jsonb;
  v_pid uuid;
  v_qty int;
begin
  if old.status is distinct from 'cancelled' and new.status = 'cancelled' then
    v_dir := 1;
  elsif old.status = 'cancelled' and new.status is distinct from 'cancelled' then
    v_dir := -1;
  else
    return new;
  end if;

  for v_item in select * from jsonb_array_elements(coalesce(new.items, '[]'::jsonb))
  loop
    if coalesce(v_item->>'id', '') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      v_pid := (v_item->>'id')::uuid;
      v_qty := greatest(1, coalesce((v_item->>'qty')::int, 1));
      update public.products
      set stock = case when stock is null then null else greatest(0, stock + v_dir * v_qty) end,
          available = case
            when stock is null then available
            when v_dir = 1 and stock = 0 and v_qty > 0 then true
            when v_dir = -1 and greatest(0, stock - v_qty) <= 0 then false
            else available
          end
      where id = v_pid;
    end if;
  end loop;
  return new;
end $$;

drop trigger if exists trg_order_stock_status on public.orders;
create trigger trg_order_stock_status
  after update of status on public.orders
  for each row execute function public.handle_order_status_stock();

-- RLS
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.brands enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.reviews enable row level security;
alter table public.favorites enable row level security;
alter table public.coupons enable row level security;
alter table public.contact_messages enable row level security;
alter table public.orders enable row level security;
alter table public.site_settings enable row level security;
alter table public.activity_logs enable row level security;
alter table public.coupon_usages enable row level security;
alter table public.integration_secrets enable row level security;
alter table public.otp_challenges enable row level security;
alter table public.rate_limits enable row level security;

drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles for select using (id = auth.uid() or public.is_staff());
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles for update using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));
drop policy if exists "admin manage profile roles" on public.profiles;
create policy "admin manage profile roles" on public.profiles for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "public read categories" on public.categories;
create policy "public read categories" on public.categories for select using (true);
drop policy if exists "public read brands" on public.brands;
create policy "public read brands" on public.brands for select using (true);
drop policy if exists "public read published products" on public.products;
create policy "public read published products" on public.products for select using (published or public.is_staff());
drop policy if exists "public read images" on public.product_images;
create policy "public read images" on public.product_images for select using (true);
drop policy if exists "public read reviews" on public.reviews;
drop policy if exists "public read approved reviews" on public.reviews;
create policy "public read approved reviews" on public.reviews for select using (approved or public.is_staff());
drop policy if exists "anyone adds review" on public.reviews;
create policy "anyone adds review" on public.reviews for insert with check (true);
drop policy if exists "staff manage reviews" on public.reviews;
create policy "staff manage reviews" on public.reviews for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "public read settings" on public.site_settings;
create policy "public read settings" on public.site_settings for select using (true);
drop policy if exists "public read active coupons" on public.coupons;
create policy "public read active coupons" on public.coupons for select using (active or public.is_staff());

drop policy if exists "anyone creates order" on public.orders;
drop policy if exists "staff manage categories" on public.categories;
create policy "staff manage categories" on public.categories for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "staff manage brands" on public.brands;
create policy "staff manage brands" on public.brands for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "staff manage products" on public.products;
create policy "staff manage products" on public.products for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "staff manage images" on public.product_images;
create policy "staff manage images" on public.product_images for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "staff manage settings" on public.site_settings;
create policy "staff manage settings" on public.site_settings for all using (public.is_staff()) with check (public.is_staff());
drop policy if exists "admin manage integration secrets" on public.integration_secrets;
create policy "admin manage integration secrets" on public.integration_secrets for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "staff manage coupons" on public.coupons;
create policy "staff manage coupons" on public.coupons for all using (public.is_staff()) with check (public.is_staff());

drop policy if exists "own favorites" on public.favorites;
create policy "own favorites" on public.favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "anyone sends message" on public.contact_messages;
create policy "anyone sends message" on public.contact_messages for insert with check (true);
drop policy if exists "staff read messages" on public.contact_messages;
create policy "staff read messages" on public.contact_messages for select using (public.is_support_or_staff());
drop policy if exists "staff update messages" on public.contact_messages;
create policy "staff update messages" on public.contact_messages for update using (public.is_support_or_staff()) with check (public.is_support_or_staff());
drop policy if exists "staff delete messages" on public.contact_messages;
create policy "staff delete messages" on public.contact_messages for delete using (public.is_staff());

drop policy if exists "own or staff read orders" on public.orders;
create policy "own or staff read orders" on public.orders for select using (user_id = auth.uid() or public.is_support_or_staff());
drop policy if exists "staff update orders" on public.orders;
create policy "staff update orders" on public.orders for update using (public.is_support_or_staff()) with check (public.is_support_or_staff());
drop policy if exists "staff delete orders" on public.orders;
create policy "staff delete orders" on public.orders for delete using (public.is_staff());

drop policy if exists "staff read logs" on public.activity_logs;
create policy "staff read logs" on public.activity_logs for select using (public.is_staff());
drop policy if exists "staff insert logs" on public.activity_logs;
create policy "staff insert logs" on public.activity_logs for insert with check (public.is_staff());
drop policy if exists "staff manage coupon usages" on public.coupon_usages;
create policy "staff manage coupon usages" on public.coupon_usages for all using (public.is_staff()) with check (public.is_staff());

-- إعداد حاوية الصور (Supabase Storage)
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif']::text[]
where id = 'product-images';

drop policy if exists "public read product images bucket" on storage.objects;
create policy "public read product images bucket"
  on storage.objects for select using (bucket_id = 'product-images');
drop policy if exists "staff upload product images" on storage.objects;
create policy "staff upload product images"
  on storage.objects for insert with check (bucket_id = 'product-images' and public.is_staff());
drop policy if exists "staff delete product images" on storage.objects;
create policy "staff delete product images"
  on storage.objects for delete using (bucket_id = 'product-images' and public.is_staff());

-- بيانات أولية: الأقسام فقط (لا منتجات وهمية)
insert into public.categories (slug, name, name_en, icon, sort_order) values
  ('molasses','المعسل','Molasses','م',1),
  ('flavors','النكهات','Flavors','ن',2),
  ('shisha','الشيش','Shisha','ش',3),
  ('e-shisha','الشيش الإلكترونية','E-Shisha','إ',4),
  ('charcoal','الفحم','Charcoal','ف',5)
on conflict (slug) do nothing;
