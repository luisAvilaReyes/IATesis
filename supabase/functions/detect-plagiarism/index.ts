import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

const THRESHOLD = 0.85;

// ── Rate Limiting ──────────────────────────────────────────────────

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

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || a.length !== b.length) return 0;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) || 1);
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

    const { advance_id } = await req.json();
    if (!advance_id) throw new Error("advance_id es requerido");

    const { data: sourceChunks } = await supabase
      .from("document_chunks")
      .select("id, embedding, advance_id")
      .eq("advance_id", advance_id)
      .not("embedding", "is", null);

    if (!sourceChunks?.length) {
      return new Response(
        JSON.stringify({ success: true, alerts: 0, message: "Sin chunks con embedding" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const program = (await supabase.from("advances").select("thesis_templates(program)").eq("id", advance_id).single()).data;
    const prog = program?.thesis_templates?.program;

    let query = supabase
      .from("document_chunks")
      .select("id, embedding, advance_id")
      .neq("advance_id", advance_id)
      .not("embedding", "is", null)
      .limit(200);

    if (prog) query = query.eq("program", prog);

    const { data: otherChunks } = await query;
    const alerts: { a: string; b: string; score: number }[] = [];
    const seen = new Set<string>();

    for (const sc of sourceChunks) {
      const embA = sc.embedding as number[];
      for (const oc of otherChunks ?? []) {
        const embB = oc.embedding as number[];
        const score = cosineSimilarity(embA, embB);
        if (score >= THRESHOLD) {
          const key = [sc.advance_id, oc.advance_id].sort().join(":");
          if (!seen.has(key)) {
            seen.add(key);
            alerts.push({ a: sc.advance_id, b: oc.advance_id, score });
          }
        }
      }
    }

    for (const alert of alerts) {
      await supabase.from("plagiarism_alerts").upsert({
        advance_a_id: alert.a,
        advance_b_id: alert.b,
        similarity_score: alert.score,
        status: alert.score >= 0.92 ? "critico" : "advertencia",
      }, { onConflict: "advance_a_id,advance_b_id", ignoreDuplicates: false }).catch(() => {
        return supabase.from("plagiarism_alerts").insert({
          advance_a_id: alert.a,
          advance_b_id: alert.b,
          similarity_score: alert.score,
          status: alert.score >= 0.92 ? "critico" : "advertencia",
        });
      });
    }

    return new Response(
      JSON.stringify({ success: true, alerts: alerts.length }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
