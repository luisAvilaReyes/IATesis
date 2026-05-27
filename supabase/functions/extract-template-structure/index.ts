// Extrae estructura y rúbrica de plantillas institucionales (Módulo 02)

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

async function downloadFile(supabase: ReturnType<typeof createClient>, storagePath: string) {
  const { data, error } = await supabase.storage.from("thesis-documents").download(storagePath);
  if (error) throw new Error(`Storage: ${error.message}`);
  return await data.arrayBuffer();
}

async function extractStructureWithGemini(buffer: ArrayBuffer, fileName: string) {
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) throw new Error("GEMINI_API_KEY no configurada");

  const ext = fileName.split(".").pop()?.toLowerCase();
  const mimeType = ext === "pdf"
    ? "application/pdf"
    : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const base64 = btoa(binary);

  const prompt = `Analiza este documento plantilla de tesis institucional.
Responde SOLO con JSON válido:
{
  "sections": [
    { "title": "nombre sección", "subsections": ["sub1"], "required": true, "description": "qué debe incluir" }
  ],
  "expected_formats": ["pdf", "docx"],
  "notes": "observaciones generales",
  "rubric": {
    "dimensions": [
      { "name": "Estructura", "weight": 0.25, "criteria": ["criterio1"] },
      { "name": "Contenido", "weight": 0.35, "criteria": ["criterio1"] },
      { "name": "Forma", "weight": 0.20, "criteria": ["criterio1"] },
      { "name": "Calidad", "weight": 0.20, "criteria": ["criterio1"] }
    ]
  }
}`;

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: prompt },
            { inline_data: { mime_type: mimeType, data: base64 } },
          ],
        }],
        generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
      }),
    }
  );

  const result = await response.json();
  const raw = result.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
  const parsed = JSON.parse(raw);
  return {
    extracted_structure: parsed.sections ? { sections: parsed.sections, expected_formats: parsed.expected_formats, notes: parsed.notes } : parsed,
    rubric: parsed.rubric ?? null,
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { template_id } = await req.json();
    if (!template_id) throw new Error("template_id es requerido");

    const { data: template, error } = await supabase
      .from("thesis_templates")
      .select("*")
      .eq("id", template_id)
      .single();
    if (error) throw error;
    if (!template.storage_path) throw new Error("La plantilla no tiene documento adjunto");

    const buffer = await downloadFile(supabase, template.storage_path);
    const fileName = template.storage_path.split("/").pop() ?? "template.pdf";
    const { extracted_structure, rubric } = await extractStructureWithGemini(buffer, fileName);

    await supabase
      .from("thesis_templates")
      .update({ extracted_structure, rubric })
      .eq("id", template_id);

    return new Response(
      JSON.stringify({ success: true, template_id, sections: extracted_structure?.sections?.length ?? 0 }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error desconocido";
    console.error("extract-template-structure:", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
