// Supabase Edge Function: إنشاء جلسة الدفع الإلكتروني بأمان من الخادم (Tap / Moyasar)
// للنشر: supabase functions deploy create-payment
// المتغيرات المطلوبة في Supabase Secrets:
//   TAP_SECRET_KEY أو MOYASAR_SECRET_KEY
//   SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

function allowedOrigin(req: Request) {
  const configured = Deno.env.get("SITE_URL")?.trim();
  const origin = req.headers.get("origin");
  if (configured) return origin === new URL(configured).origin ? origin : new URL(configured).origin;
  return origin || "*";
}

function corsHeaders(req: Request) {
  return {
    "Access-Control-Allow-Origin": allowedOrigin(req),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

Deno.serve(async (req) => {
  const headers = corsHeaders(req);
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }
  const origin = req.headers.get("origin");
  const siteUrl = Deno.env.get("SITE_URL");
  if (origin && siteUrl && origin !== new URL(siteUrl).origin) {
    return new Response(JSON.stringify({ error: "Forbidden" }), {
      status: 403,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }

  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const { orderId, provider } = await req.json();
    if (!orderId || !provider) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const jwt = authHeader.slice("Bearer ".length);
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser(jwt);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Authentication required" }), {
        status: 401,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRole);
    const { data: allowed } = await adminClient.rpc("consume_rate_limit", {
      p_key: `payment-create:${user.id}`,
      p_limit: 10,
      p_window_seconds: 60,
    });
    if (allowed !== true) {
      return new Response(JSON.stringify({ error: "Too many requests" }), {
        status: 429,
        headers: { ...headers, "Content-Type": "application/json", "Retry-After": "60" },
      });
    }

    const { data: order, error: orderErr } = await adminClient
      .from("orders")
      .select("id,user_id,customer_name,phone,total,payment_status")
      .eq("id", orderId)
      .single();

    if (orderErr || !order) {
      return new Response(JSON.stringify({ error: "Order not found" }), {
        status: 404,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }
    if (order.user_id !== user.id) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    if (order.payment_status !== "unpaid") {
      return new Response(JSON.stringify({ error: "Payment is not available for this order" }), {
        status: 409,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    const configuredSite = Deno.env.get("SITE_URL");
    if (!configuredSite) {
      throw new Error("SITE_URL not configured");
    }
    const callbackUrl = `${new URL(configuredSite).origin}/payment/callback?orderId=${encodeURIComponent(order.id)}&provider=${encodeURIComponent(provider)}`;

    if (provider === "tap") {
      const secret = Deno.env.get("TAP_SECRET_KEY");
      if (!secret) throw new Error("TAP_SECRET_KEY not configured");

      const digits = String(order.phone || "").replace(/\D/g, "");
      const res = await fetch("https://api.tap.company/v2/charges", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${secret}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: Number(order.total),
          currency: "SAR",
          customer_initiated: true,
          threeDSecure: true,
          description: `Order #${order.id}`,
          reference: { order: String(order.id) },
          customer: {
            first_name: order.customer_name || "Customer",
            phone: digits ? { country_code: "966", number: digits.slice(-9) } : undefined,
          },
          source: { id: "src_all" },
          redirect: { url: callbackUrl },
        }),
      });
      const charge = await res.json();
      const redirectUrl = charge?.transaction?.url;
      if (!redirectUrl) {
        throw new Error("Payment gateway rejected the request");
      }
      await adminClient.from("orders").update({
        payment_ref: `tap:${charge.id}`,
      }).eq("id", order.id).eq("payment_status", "unpaid");
      return new Response(JSON.stringify({ url: redirectUrl }), {
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    if (provider === "moyasar") {
      const secret = Deno.env.get("MOYASAR_SECRET_KEY");
      if (!secret) throw new Error("MOYASAR_SECRET_KEY not configured");

      const auth = btoa(`${secret}:`);
      const res = await fetch("https://api.moyasar.com/v1/invoices", {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: Math.round(Number(order.total) * 100),
          currency: "SAR",
          description: `Order #${order.id}`,
          callback_url: callbackUrl,
          success_url: callbackUrl,
          metadata: { order_id: order.id },
        }),
      });
      const inv = await res.json();
      if (!inv?.url) {
        throw new Error("Payment gateway rejected the request");
      }
      await adminClient.from("orders").update({
        payment_ref: `moyasar:${inv.id}`,
      }).eq("id", order.id).eq("payment_status", "unpaid");
      return new Response(JSON.stringify({ url: inv.url }), {
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unsupported provider" }), {
      status: 400,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("create-payment failed", err instanceof Error ? err.name : "unknown");
    return new Response(JSON.stringify({ error: "Unable to create payment" }), {
      status: 500,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }
});
