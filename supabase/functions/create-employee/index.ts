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
    const callerRole = caller?.role;
    if (!["admin", "content_manager"].includes(callerRole || "")) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers });
    }

    const body = await req.json();
    const action = String(body.action || "");
    const password = String(body.password || "");
    if (password.length < 12 || password.length > 128) {
      return new Response(JSON.stringify({ error: "Password must be between 12 and 128 characters" }), {
        status: 400,
        headers,
      });
    }

    if (action === "set_password") {
      const userId = String(body.userId || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
        return new Response(JSON.stringify({ error: "Invalid user" }), { status: 400, headers });
      }
      if (userId === authData.user.id) {
        return new Response(JSON.stringify({ error: "Use account security settings to change your own password" }), {
          status: 403,
          headers,
        });
      }
      if (callerRole !== "admin") {
        const { data: target } = await adminClient
          .from("profiles")
          .select("role")
          .eq("id", userId)
          .single();
        if (!target || !["content_manager", "support"].includes(target.role)) {
          return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers });
        }
      }
      const { error } = await adminClient.auth.admin.updateUserById(userId, { password });
      if (error) {
        return new Response(JSON.stringify({ error: "Could not change employee password" }), {
          status: 500,
          headers,
        });
      }
    } else if (action === "create") {
      const email = String(body.email || "").trim().toLowerCase();
      const fullName = String(body.fullName || "").trim();
      const role = String(body.role || "");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || fullName.length < 2 || fullName.length > 120) {
        return new Response(JSON.stringify({ error: "Invalid employee details" }), { status: 400, headers });
      }
      if (!["admin", "content_manager", "support"].includes(role)) {
        return new Response(JSON.stringify({ error: "Invalid role" }), { status: 400, headers });
      }
      if (role === "admin" && callerRole !== "admin") {
        return new Response(JSON.stringify({ error: "Only an administrator can create administrators" }), {
          status: 403,
          headers,
        });
      }

      const { data: created, error: createError } = await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (createError || !created.user) {
        return new Response(JSON.stringify({ error: "Could not create employee account" }), {
          status: 409,
          headers,
        });
      }

      const { error: profileError } = await adminClient
        .from("profiles")
        .upsert({ id: created.user.id, full_name: fullName, role }, { onConflict: "id" });
      if (profileError) {
        await adminClient.auth.admin.deleteUser(created.user.id);
        return new Response(JSON.stringify({ error: "Could not assign employee role" }), {
          status: 500,
          headers,
        });
      }
    } else {
      return new Response(JSON.stringify({ error: "Unsupported action" }), { status: 400, headers });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...headers, "Content-Type": "application/json" },
    });
  } catch {
    return new Response(JSON.stringify({ error: "Unable to add employee" }), { status: 500, headers });
  }
});
