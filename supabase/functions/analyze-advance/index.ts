// Pipeline IA con retry, timeout y recuperación de errores

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, accept",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

const GEMINI_TIMEOUT_MS = Number(Deno.env.get("GEMINI_TIMEOUT_MS") ?? 60_000);
const GEMINI_MAX_RETRIES = Number(Deno.env.get("GEMINI_MAX_RETRIES") ?? 3);
const PIPELINE_MAX_MS = Number(Deno.env.get("PIPELINE_MAX_MS") ?? 540_000);
const STALE_MINUTES = 15;

// ── Resiliencia ────────────────────────────────────────────────────

function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 8192;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = GEMINI_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function withRetry<T>(
  fn: () => Promise<T>,
  label: string,
  maxAttempts = GEMINI_MAX_RETRIES
): Promise<T> {
  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e instanceof Error ? e : new Error(String(e));
      const retryable =
        lastError.name === "AbortError" ||
        /timeout|429|500|502|503|504|fetch/i.test(lastError.message);
      console.warn(`${label} intento ${attempt}/${maxAttempts}:`, lastError.message);
      if (!retryable || attempt === maxAttempts) break;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
  throw lastError ?? new Error(`${label} falló`);
}

async function markPipelineError(
  supabase: ReturnType<typeof createClient>,
  advanceId: string,
  message: string,
  attempts: number
) {
  await supabase
    .from("advances")
    .update({
      status: "error_ia",
      last_pipeline_error: message.slice(0, 2000),
      processing_attempts: attempts,
      metadata: {
        pipeline_error: message,
        failed_at: new Date().toISOString(),
      },
    })
    .eq("id", advanceId);
}

// ── Gemini ─────────────────────────────────────────────────────────

async function extractTextFromBuffer(buffer: ArrayBuffer, fileType: string): Promise<string> {
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) throw new Error("GEMINI_API_KEY no configurada");

  const base64 = bufferToBase64(buffer);
  const mimeType =
    fileType === "pdf"
      ? "application/pdf"
      : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  const response = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: "Extrae todo el texto de este documento académico. Devuelve SOLO el texto plano, sin formato Markdown." },
            { inline_data: { mime_type: mimeType, data: base64 } },
          ],
        }],
      }),
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini extracción ${response.status}: ${errText.slice(0, 300)}`);
  }

  const result = await response.json();
  const text = result.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!text.trim()) throw new Error("Gemini no devolvió texto extraíble");
  return text;
}

function chunkText(text: string, chunkSize = 1500, overlap = 150): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < text.length) {
    chunks.push(text.slice(start, start + chunkSize));
    start += chunkSize - overlap;
  }
  return chunks;
}

async function getEmbeddingsBatch(chunks: string[]): Promise<number[][]> {
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  const requests = chunks.map(text => ({
    model: "models/gemini-embedding-2",
    content: { parts: [{ text: text.slice(0, 2000) }] },
  }));
  
  const response = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-2:batchEmbedContents?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requests }),
    },
    60_000
  );
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Batch Embedding error ${response.status}: ${errText.slice(0, 200)}`);
  }
  const result = await response.json();
  return result.embeddings?.map((e: any) => e.values) ?? [];
}

async function analyzeWithGemini(text: string, templateStructure: unknown, chapterType: string) {
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  const prompt = `Eres un revisor académico experto. Analiza el avance de tesis "${chapterType}".

ESTRUCTURA ESPERADA:
${JSON.stringify(templateStructure ?? "No disponible", null, 2)}

TEXTO:
${text.slice(0, 12000)}

Responde SOLO JSON válido:
{
  "structure_score": <0-20>,
  "content_score": <0-20>,
  "form_score": <0-20>,
  "quality_score": <0-20>,
  "compliance_pct": <0-100>,
  "executive_summary": "<resumen en español>",
  "findings": [{ "section": "", "type": "faltante|error_estructural|error_contenido|error_forma|semantico", "severity": "critico|mayor|menor|sugerencia", "description": "", "improvement_example": "" }]
}`;

  const response = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
      }),
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini análisis ${response.status}: ${errText.slice(0, 300)}`);
  }

  const result = await response.json();
  const rawText = result.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
  return JSON.parse(rawText);
}

// ── Pipeline principal ─────────────────────────────────────────────

async function runPipeline(
  supabase: ReturnType<typeof createClient>,
  advanceId: string
) {
  const { data: advance, error: advErr } = await supabase
    .from("advances")
    .select("*, thesis_templates(*)")
    .eq("id", advanceId)
    .single();
  if (advErr || !advance) throw new Error(advErr?.message ?? "Avance no encontrado");

  const attempts = (advance.processing_attempts ?? 0) + 1;

  if (advance.status === "procesando_ia" && advance.processing_started_at) {
    const elapsed = Date.now() - new Date(advance.processing_started_at).getTime();
    if (elapsed < STALE_MINUTES * 60 * 1000) {
      throw new Error("El avance ya está siendo procesado. Espera unos minutos.");
    }
  }

  await supabase.from("advances").update({
    status: "procesando_ia",
    processing_started_at: new Date().toISOString(),
    processing_attempts: attempts,
    last_pipeline_error: null,
  }).eq("id", advanceId);

  const { data: fileData, error: dlErr } = await supabase.storage
    .from("thesis-documents")
    .download(advance.storage_path);
  if (dlErr) throw new Error(`Storage: ${dlErr.message}`);
  const buffer = await fileData.arrayBuffer();

  const extractedText = await withRetry(
    () => extractTextFromBuffer(buffer, advance.file_type),
    "extractText"
  );

  await supabase.from("advances").update({ extracted_text: extractedText }).eq("id", advanceId);

  await supabase.from("document_chunks").delete().eq("advance_id", advanceId);

  const chunks = chunkText(extractedText).slice(0, 40);
  
  if (chunks.length > 0) {
    const embeddings = await withRetry(() => getEmbeddingsBatch(chunks), "batchEmbed", 2);
    
    const inserts = chunks.map((chunk, i) => ({
      advance_id: advanceId,
      chunk_index: i,
      content: chunk,
      embedding: embeddings[i]?.length > 0 ? embeddings[i] : null,
      program: advance.thesis_templates?.program ?? null,
    }));
    
    // Insert en la BD en bloques de 20 para no saturar Supabase
    for (let i = 0; i < inserts.length; i += 20) {
      await supabase.from("document_chunks").insert(inserts.slice(i, i + 20));
    }
  }

  const templateStructure = advance.thesis_templates?.extracted_structure ?? null;
  const analysis = await withRetry(
    () => analyzeWithGemini(extractedText, templateStructure, advance.chapter_type),
    "analyze"
  );

  const aiGrade =
    (analysis.structure_score ?? 0) * 0.25 +
    (analysis.content_score ?? 0) * 0.35 +
    (analysis.form_score ?? 0) * 0.2 +
    (analysis.quality_score ?? 0) * 0.2;

  await supabase.from("ai_evaluations").delete().eq("advance_id", advanceId);

  const { data: evaluation, error: evalErr } = await supabase
    .from("ai_evaluations")
    .insert({
      advance_id: advanceId,
      structure_score: analysis.structure_score,
      content_score: analysis.content_score,
      form_score: analysis.form_score,
      quality_score: analysis.quality_score,
      compliance_pct: analysis.compliance_pct,
      ai_grade: aiGrade,
      executive_summary: analysis.executive_summary,
      model_used: "gemini-2.5-flash",
    })
    .select()
    .single();
  if (evalErr) throw evalErr;

  if (analysis.findings?.length > 0) {
    await supabase.from("ai_findings").insert(
      analysis.findings.map((f: Record<string, string>) => ({
        evaluation_id: evaluation.id,
        section: f.section,
        type: f.type,
        severity: f.severity,
        description: f.description,
        improvement_example: f.improvement_example ?? null,
      }))
    );
  }

  await supabase.from("advances").update({
    status: "en_revision",
    last_pipeline_error: null,
    metadata: { pipeline_completed_at: new Date().toISOString(), attempts },
  }).eq("id", advanceId);

  return { evaluation_id: evaluation.id, findings_count: analysis.findings?.length ?? 0 };
}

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

// ── Notifications ──────────────────────────────────────────────────

async function sendAnalysisNotification(
  supabase: ReturnType<typeof createClient>,
  advanceId: string,
  evaluationId: string,
  findingsCount: number
): Promise<void> {
  try {
    // Get advance details
    const { data: advance } = await supabase
      .from("advances")
      .select("student_id, title, thesis_templates(program)")
      .eq("id", advanceId)
      .single();

    if (!advance) return;

    // Get evaluation scores
    const { data: evaluation } = await supabase
      .from("ai_evaluations")
      .select("ai_grade, structure_score, content_score, form_score")
      .eq("id", evaluationId)
      .single();

    // Get student email
    const { data: student } = await supabase
      .from("profiles")
      .select("id, full_name")
      .eq("id", advance.student_id)
      .single();

    // Get findings count by severity
    const { data: findings } = await supabase
      .from("ai_findings")
      .select("severity")
      .eq("evaluation_id", evaluationId);

    const criticalCount = findings?.filter(f => f.severity === "critico").length ?? 0;
    const majorCount = findings?.filter(f => f.severity === "mayor").length ?? 0;

    // Send email (in background, don't await)
    fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/send-notification`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type: "analysis_complete",
        to: `${student?.full_name} <${student?.id}@example.com>`, // TODO: Get real email from auth
        data: {
          student_name: student?.full_name,
          title: advance.title,
          advance_id: advanceId,
          ai_grade: evaluation?.ai_grade?.toFixed(1),
          critical_findings: criticalCount,
          major_findings: majorCount,
        },
      }),
    }).catch(e => console.error("Failed to send notification:", e));
  } catch (error) {
    console.error("Notification error:", error);
    // Don't throw - notifications are best-effort
  }
}

// ── Handler ────────────────────────────────────────────────────────

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  // Rate limiting
  const ip = req.headers.get("x-forwarded-for") || "unknown";
  if (isRateLimited(ip)) {
    return new Response(JSON.stringify({ error: "Rate limited" }), {
      status: 429,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let advance_id: string | undefined;
  let supabase: ReturnType<typeof createClient> | null = null;
  let attempts = 0;

  let pipelineTimer: ReturnType<typeof setTimeout> | undefined;

  try {
    supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    await supabase.rpc("recover_stale_processing_advances");

    const body = await req.json();
    advance_id = body.advance_id;
    if (!advance_id) throw new Error("advance_id es requerido");

    const { data: row } = await supabase.from("advances").select("processing_attempts, status").eq("id", advance_id).single();
    attempts = (row?.processing_attempts ?? 0) + 1;

    if (attempts > GEMINI_MAX_RETRIES) {
      await markPipelineError(supabase, advance_id, `Máximo de reintentos (${GEMINI_MAX_RETRIES}) alcanzado`, attempts);
      return new Response(JSON.stringify({ error: "max_retries_exceeded" }), {
        status: 429,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const result = await Promise.race([
      runPipeline(supabase, advance_id),
      new Promise<never>((_, reject) => {
        pipelineTimer = setTimeout(
          () => reject(new Error(`Pipeline timeout global (${PIPELINE_MAX_MS}ms)`)),
          PIPELINE_MAX_MS
        );
      }),
    ]);

    if (pipelineTimer) clearTimeout(pipelineTimer);

    // Send notification in background (don't wait for it)
    if (advance_id && result.evaluation_id) {
      sendAnalysisNotification(supabase, advance_id, result.evaluation_id, result.findings_count).catch(
        e => console.error("Notification failed:", e)
      );
    }

    return new Response(JSON.stringify({ success: true, ...result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    if (pipelineTimer) clearTimeout(pipelineTimer);
    const message = error instanceof Error ? error.message : "Error desconocido";
    console.error("Pipeline error:", message);

    if (advance_id && supabase) {
      await markPipelineError(supabase, advance_id, message, attempts);
    }

    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
