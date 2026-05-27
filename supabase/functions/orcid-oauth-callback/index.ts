// ORCID OAuth Callback Handler
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, accept",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

// ── Rate Limiting ──────────────────────────────────────────────
const requestCache = new Map<string, number[]>();

function isRateLimited(ip: string, maxPerMinute = 100): boolean {
  const now = Date.now();
  const minute = 60_000;
  const timestamps = requestCache.get(ip) || [];
  const recent = timestamps.filter(t => now - t < minute);
  if (recent.length >= maxPerMinute) return true;
  recent.push(now);
  requestCache.set(ip, recent);
  return false;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  // Rate limiting
  const ip = req.headers.get("x-forwarded-for") || "unknown";
  if (isRateLimited(ip)) {
    return new Response(JSON.stringify({ error: "Rate limited" }), {
      status: 429,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const url = new URL(req.url);
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");

    if (!code || !state) {
      throw new Error("Missing code or state");
    }

    const clientId = Deno.env.get("ORCID_CLIENT_ID");
    const clientSecret = Deno.env.get("ORCID_CLIENT_SECRET");

    if (!clientId || !clientSecret) {
      throw new Error("ORCID credentials not configured");
    }

    // Exchange code for access token
    const tokenResponse = await fetch("https://orcid.org/oauth/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${new URL(req.url).origin}/api/orcid-callback`,
      }).toString(),
    });

    if (!tokenResponse.ok) {
      throw new Error(`ORCID token error: ${tokenResponse.statusText}`);
    }

    const { access_token, orcid } = await tokenResponse.json();

    // Save to database
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { error } = await supabase
      .from("profiles")
      .update({
        orcid_id: orcid,
        orcid_access_token: access_token,
      })
      .eq("id", state); // state should be user_id

    if (error) throw error;

    // Redirect back to app
    const redirectUrl = new URL("https://revision-ia.vercel.app"); // TODO: Change to your domain
    redirectUrl.searchParams.set("orcid", orcid);
    redirectUrl.searchParams.set("success", "true");

    return new Response(null, {
      status: 302,
      headers: { Location: redirectUrl.toString() },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("ORCID callback error:", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
