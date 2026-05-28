// Email notifications con Resend/Mailgun
import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, accept",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

// ── Rate Limiting (por IP) ──────────────────────────────────────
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

// ── Email Templates ────────────────────────────────────────────
function getTemplate(type: string, data: Record<string, any>): { subject: string; html: string } {
  const baseUrl = "https://revision-ia.vercel.app"; // TODO: Cambiar a tu dominio

  const templates: Record<string, any> = {
    analysis_complete: {
      subject: `✓ Tu avance "${data.title}" ha sido evaluado`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Evaluación completada</h2>
          <p>Hola <strong>${data.student_name}</strong>,</p>
          <p>Tu avance "<strong>${data.title}</strong>" ha sido analizado por IA.</p>
          <p><strong>Resultados:</strong></p>
          <ul>
            <li>Calificación IA: <strong>${data.ai_grade}/20</strong></li>
            <li>Hallazgos críticos: ${data.critical_findings}</li>
            <li>Hallazgos mayores: ${data.major_findings}</li>
          </ul>
          <p><a href="${baseUrl}/advances/${data.advance_id}/review" style="background: #6366f1; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; display: inline-block;">Ver evaluación</a></p>
          <p style="color: #666; font-size: 12px; margin-top: 20px;">No responda este email. Es una notificación automática.</p>
        </div>
      `,
    },
    status_changed: {
      subject: `Estado actualizado: ${data.title}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2>Cambio de estado</h2>
          <p>Hola <strong>${data.user_name}</strong>,</p>
          <p>El avance "<strong>${data.title}</strong>" cambió a estado: <strong>${data.new_status}</strong></p>
          <p><a href="${baseUrl}/advances/${data.advance_id}" style="background: #6366f1; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; display: inline-block;">Ver avance</a></p>
        </div>
      `,
    },
    critical_finding: {
      subject: `⚠️ Hallazgo crítico en "${data.title}"`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #dc2626;">Hallazgo crítico detectado</h2>
          <p>Hola <strong>${data.reviewer_name}</strong>,</p>
          <p>Se encontró un <strong>hallazgo crítico</strong> en el avance "<strong>${data.title}</strong>":</p>
          <blockquote style="background: #fee2e2; border-left: 4px solid #dc2626; padding: 15px; margin: 15px 0;">
            <p><strong>${data.finding_type}</strong> en sección "${data.section}"</p>
            <p>${data.description}</p>
          </blockquote>
          <p><a href="${baseUrl}/advances/${data.advance_id}/review" style="background: #dc2626; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; display: inline-block;">Revisar ahora</a></p>
        </div>
      `,
    },
  };

  return templates[type] || { subject: "Notificación", html: "<p>Error en email</p>" };
}

// ── Send Email ─────────────────────────────────────────────────
async function sendEmailResend(to: string, subject: string, html: string): Promise<boolean> {
  const apiKey = Deno.env.get("RESEND_API_KEY");

  if (!apiKey) {
    console.error("Resend API key missing");
    return false;
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        // En Resend (gratis/sin verificar dominio), 'from' debe usar este correo por defecto:
        from: "RevisionIA <onboarding@resend.dev>",
        to: to, // Ojo: en la capa gratis, solo puedes enviar correos a la dirección con la que te registraste en Resend.
        subject: subject,
        html: html,
      }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error("Resend API error:", errorData);
      return false;
    }

    return true;
  } catch (error) {
    console.error("Resend fetch error:", error);
    return false;
  }
}

// ── Main Handler ───────────────────────────────────────────────
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  // Rate limiting
  const ip = req.headers.get("x-forwarded-for") || "unknown";
  if (isRateLimited(ip, 100)) {
    return new Response(JSON.stringify({ error: "Rate limited" }), {
      status: 429,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { type, to, data } = await req.json();

    if (!type || !to || !data) {
      throw new Error("Missing type, to, or data");
    }

    const { subject, html } = getTemplate(type, data);
    const sent = await sendEmailResend(to, subject, html);

    return new Response(
      JSON.stringify({ success: sent, message: sent ? "Email sent" : "Failed to send" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
