import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = (req: Request) => {
  const configured = Deno.env.get("SITE_URL")?.trim();
  const origin = req.headers.get("origin");
  return {
    "Access-Control-Allow-Origin": configured && origin === new URL(configured).origin ? origin : configured ? new URL(configured).origin : "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
};

Deno.serve(async (req) => {
  const headers = corsHeaders(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
  }

  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Authentication required" }), { status: 401, headers });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRole = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const jwt = authHeader.slice("Bearer ".length);
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${jwt}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await userClient.auth.getUser(jwt);
    if (authError || !authData.user) {
      return new Response(JSON.stringify({ error: "Authentication required" }), { status: 401, headers });
    }

    const adminClient = createClient(supabaseUrl, serviceRole);
    const { data: caller } = await adminClient
      .from("profiles")
      .select("role")
      .eq("id", authData.user.id)
      .single();
    if (caller?.role !== "admin") {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers });
    }

    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const fullName = String(body.fullName || "").trim();
    const role = String(body.role || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || fullName.length < 2 || fullName.length > 120) {
      return new Response(JSON.stringify({ error: "Invalid employee details" }), { status: 400, headers });
    }
    if (!["admin", "content_manager", "support"].includes(role)) {
      return new Response(JSON.stringify({ error: "Invalid role" }), { status: 400, headers });
    }

    const siteUrl = Deno.env.get("SITE_URL");
    const { data: invited, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName },
      redirectTo: siteUrl ? `${new URL(siteUrl).origin}/account` : undefined,
    });
    if (inviteError || !invited.user) {
      return new Response(JSON.stringify({ error: "Could not invite employee" }), { status: 409, headers });
    }

    const { error: profileError } = await adminClient
      .from("profiles")
      .upsert({ id: invited.user.id, full_name: fullName, role }, { onConflict: "id" });
    if (profileError) {
      return new Response(JSON.stringify({ error: "Could not assign employee role" }), { status: 500, headers });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Unable to add employee" }), { status: 500, headers });
  }
});
