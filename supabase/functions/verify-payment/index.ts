// Supabase Edge Function: التحقق الآمن من الدفع الإلكتروني (Moyasar / Tap)
// للنشر: supabase functions deploy verify-payment
// المتغيرات المطلوبة في Supabase Secrets:
//   MOYASAR_SECRET_KEY أو TAP_SECRET_KEY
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
    const { provider, paymentId, orderId } = await req.json();
    if (!provider || !paymentId || !orderId) {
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
      p_key: `payment-verify:${user.id}`,
      p_limit: 20,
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
      .select("id,user_id,total,payment_status,payment_ref")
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

    if (order.payment_status === "paid") {
      const alreadyVerified =
        (provider === "tap" && order.payment_ref === `tap:${paymentId}`) ||
        (provider === "moyasar" && order.payment_ref?.startsWith("moyasar:"));
      return new Response(JSON.stringify({
        paid: alreadyVerified,
        status: alreadyVerified ? "already_paid" : "paid_to_another_reference",
        orderId,
      }), {
        status: alreadyVerified ? 200 : 409,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    if (provider === "tap" && order.payment_ref !== `tap:${paymentId}`) {
      return new Response(JSON.stringify({ error: "Payment does not match this order" }), {
        status: 409,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    let paid = false;
    let gatewayStatus = "unknown";

    if (provider === "moyasar") {
      const secret = Deno.env.get("MOYASAR_SECRET_KEY");
      if (!secret) throw new Error("MOYASAR_SECRET_KEY not configured");
      const auth = btoa(`${secret}:`);
      const res = await fetch(`https://api.moyasar.com/v1/payments/${encodeURIComponent(paymentId)}`, {
        headers: { Authorization: `Basic ${auth}` },
      });
      const payment = await res.json();
      gatewayStatus = payment.status;
      const expectedHalalas = Math.round(Number(order.total) * 100);
      if (order.payment_ref !== `moyasar:${payment.invoice_id}`) {
        return new Response(JSON.stringify({ error: "Payment does not match this order" }), {
          status: 409,
          headers: { ...headers, "Content-Type": "application/json" },
        });
      }
      paid = payment.status === "paid"
        && Number(payment.amount) === expectedHalalas;
    } else if (provider === "tap") {
      const secret = Deno.env.get("TAP_SECRET_KEY");
      if (!secret) throw new Error("TAP_SECRET_KEY not configured");
      const res = await fetch(`https://api.tap.company/v2/charges/${encodeURIComponent(paymentId)}`, {
        headers: { Authorization: `Bearer ${secret}` },
      });
      const charge = await res.json();
      gatewayStatus = charge.status;
      paid = charge.status === "CAPTURED"
        && String(charge.reference?.order || "") === String(order.id)
        && Math.round(Number(charge.amount) * 100) === Math.round(Number(order.total) * 100);
    } else {
      return new Response(JSON.stringify({ error: "Unsupported provider" }), {
        status: 400,
        headers: { ...headers, "Content-Type": "application/json" },
      });
    }

    if (paid) {
      await adminClient
        .from("orders")
        .update({
          payment_status: "paid",
          payment_ref: `${provider}:${paymentId}`,
          status: "processing",
        })
        .eq("id", orderId);
    } else if (gatewayStatus !== "unknown") {
      await adminClient
        .from("orders")
        .update({
          payment_status: "unpaid",
          payment_ref: `${provider}:${paymentId}`,
        })
        .eq("id", orderId)
        .eq("payment_status", "unpaid");
    }

    return new Response(JSON.stringify({ paid, status: gatewayStatus, orderId }), {
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("verify-payment failed", err instanceof Error ? err.name : "unknown");
    return new Response(JSON.stringify({ error: "Unable to verify payment" }), {
      status: 500,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  }
});
