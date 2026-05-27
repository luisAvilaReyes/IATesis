    // Fetch ORCID Publications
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
        const supabase = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
        );

        const { data: { user } } = await supabase.auth.getUser(
        req.headers.get("authorization")?.replace("Bearer ", "") || ""
        );

        if (!user) throw new Error("Unauthorized");

        // Get ORCID profile
        const { data: profile } = await supabase
        .from("profiles")
        .select("orcid_id, orcid_access_token")
        .eq("id", user.id)
        .single();

        if (!profile?.orcid_id || !profile.orcid_access_token) {
        throw new Error("No ORCID connected");
        }

        // Fetch publications from ORCID
        const response = await fetch(`https://pub.orcid.org/v3.0/${profile.orcid_id}/works`, {
        headers: {
            Authorization: `Bearer ${profile.orcid_access_token}`,
            "Content-Type": "application/vnd.orcid+json",
        },
        });

        if (!response.ok) throw new Error("Failed to fetch ORCID publications");

        const orcidData = await response.json();
        const publications = orcidData.group?.map((g: any) => {
        const work = g["work-summary"]?.[0];
        return {
            title: work?.title?.["title"]?.value,
            year: work?.["publication-date"]?.year?.value,
            doi: work?.["external-ids"]?.["external-id"]?.find((e: any) => e["external-id-type"] === "doi")?.["external-id-value"],
            url: work?.url?.value,
            type: work?.type,
        };
        }) ?? [];

        // Update profiles with publications
        await supabase
        .from("profiles")
        .update({ orcid_publications: publications })
        .eq("id", user.id);

        return new Response(JSON.stringify({ success: true, publications }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : "Unknown error";
        console.error("ORCID fetch error:", message);
        return new Response(JSON.stringify({ error: message }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
    }
    });
