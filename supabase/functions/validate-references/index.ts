import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, accept",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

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

async function extractReferences(text: string): Promise<string[]> {
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `Extrae todas las referencias bibliográficas del siguiente texto. Responde SOLO JSON: { "references": ["ref1", "ref2"] }\n\n${text.slice(0, 15000)}`,
          }],
        }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
      }),
    }
  );
  const result = await response.json();
  const raw = result.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
  const parsed = JSON.parse(raw);
  return parsed.references ?? [];
}

async function validateWithCrossref(ref: string): Promise<{ status: string; data: unknown }> {
  const q = encodeURIComponent(ref.slice(0, 200));
  await new Promise((r) => setTimeout(r, 1000));
  const res = await fetch(`https://api.crossref.org/works?query.bibliographic=${q}&rows=1`, {
    headers: { "User-Agent": "RevisionIA/1.0 (mailto:support@revision-ia.local)" },
  });
  if (!res.ok) return { status: "not_found", data: null };
  const json = await res.json();
  const item = json.message?.items?.[0];
  if (!item) return { status: "not_found", data: null };
  const score = item.score ?? 0;
  if (score > 80) return { status: "valido", data: item };
  if (score > 40) return { status: "partial", data: item };
  return { status: "no_encontrado", data: item };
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

    const { data: advance } = await supabase
      .from("advances")
      .select("extracted_text")
      .eq("id", advance_id)
      .single();

    if (!advance?.extracted_text) throw new Error("El avance no tiene texto extraído");

    const refs = await extractReferences(advance.extracted_text);
    const results = [];

    for (const raw of refs.slice(0, 15)) {
      const { status, data } = await validateWithCrossref(raw);
      const row = {
        advance_id,
        raw_text: raw,
        crossref_status: status,
        crossref_data: data,
      };
      await supabase.from("bibliography_references").insert(row);
      results.push(row);
    }

    return new Response(
      JSON.stringify({ success: true, count: results.length }),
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
