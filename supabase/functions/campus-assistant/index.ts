// Campus AI assistant Supabase Edge Function.
// Required secrets: AI_GATEWAY_URL, AI_GATEWAY_API_KEY, AI_MODEL.
// Supabase provides SUPABASE_URL and SUPABASE_ANON_KEY automatically in hosted functions.
// Optional secret: CAMPUS_ALLOWED_ORIGINS (comma-separated browser origins).
// This function does not read or modify student/database records.

const DEFAULT_ALLOWED_ORIGINS = [
  "https://schoolinformationsystem.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];
const MAX_BODY_BYTES = 16_384;
const MAX_MESSAGE_LENGTH = 1_000;
const UPSTREAM_TIMEOUT_MS = 20_000;

function allowedOrigins(): Set<string> {
  const configured = Deno.env.get("CAMPUS_ALLOWED_ORIGINS");
  const values = configured
    ? configured.split(",").map((origin) => origin.trim()).filter(Boolean)
    : DEFAULT_ALLOWED_ORIGINS;
  return new Set(values);
}

function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && allowedOrigins().has(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(body: unknown, status = 200, origin: string | null = null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin");
  const origins = allowedOrigins();
  if (origin && !origins.has(origin)) return json({ error: "Origin is not allowed." }, 403);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);

  const authorization = request.headers.get("Authorization");
  const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);
  if (!match) return json({ error: "Sign in to use the assistant." }, 401, origin);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!supabaseUrl || !supabaseKey) {
    return json({ error: "Assistant authentication is not configured." }, 503, origin);
  }

  let normalizedSupabaseUrl: URL;
  try {
    normalizedSupabaseUrl = new URL(supabaseUrl);
    if (normalizedSupabaseUrl.protocol !== "https:") throw new Error("HTTPS required");
  } catch {
    return json({ error: "Assistant authentication is not configured correctly." }, 503, origin);
  }

  try {
    const authResponse = await fetch(new URL("/auth/v1/user", normalizedSupabaseUrl), {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${match[1]}` },
      signal: AbortSignal.timeout(8_000),
    });
    if (!authResponse.ok) {
      return json({ error: "Your session is invalid or expired. Sign in again." }, 401, origin);
    }
  } catch {
    return json({ error: "Could not validate your session. Try again shortly." }, 503, origin);
  }

  const gatewayUrl = Deno.env.get("AI_GATEWAY_URL");
  const gatewayKey = Deno.env.get("AI_GATEWAY_API_KEY");
  const model = Deno.env.get("AI_MODEL");
  if (!gatewayUrl || !gatewayKey || !model) {
    return json({ error: "AI provider is not configured. Contact the app administrator." }, 503, origin);
  }

  let parsedGatewayUrl: URL;
  try {
    parsedGatewayUrl = new URL(gatewayUrl);
    if (parsedGatewayUrl.protocol !== "https:") throw new Error("HTTPS required");
  } catch {
    return json({ error: "AI provider URL is not configured correctly." }, 503, origin);
  }

  const contentLength = Number(request.headers.get("Content-Length") ?? 0);
  if (contentLength > MAX_BODY_BYTES) {
    return json({ error: "Request body is too large." }, 413, origin);
  }

  let body: unknown;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return json({ error: "Request body is too large." }, 413, origin);
    }
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Request body must be valid JSON." }, 400, origin);
  }

  const message = (body as { message?: unknown } | null)?.message;
  if (typeof message !== "string" || !message.trim() || message.length > MAX_MESSAGE_LENGTH) {
    return json({ error: `Enter a question of 1–${MAX_MESSAGE_LENGTH} characters.` }, 400, origin);
  }

  try {
    const upstream = await fetch(parsedGatewayUrl, {
      method: "POST",
      headers: { Authorization: `Bearer ${gatewayKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: 500,
        messages: [
          {
            role: "system",
            content:
              "You are Campus, a helpful assistant for a school information app. Answer general school and app-navigation questions clearly and briefly. App sections are Overview, My classes, Assignments, Attendance, Grades, Schedule, Directory, and Resources. Do not claim to access student records, grades, payments, or private school data. Never ask for passwords, verification codes, or payment credentials. For account-specific information, direct the user to sign in and use the relevant app section or contact their school administrator.",
          },
          { role: "user", content: message.trim() },
        ],
      }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!upstream.ok) {
      console.error("AI gateway returned status", upstream.status);
      return json({ error: "The AI service could not answer right now. Try again shortly." }, 502, origin);
    }

    let result: unknown;
    try {
      result = await upstream.json();
    } catch {
      return json({ error: "The AI service returned an invalid response. Please try again." }, 502, origin);
    }
    const reply = (result as { choices?: Array<{ message?: { content?: unknown } }> })
      ?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) {
      return json({ error: "The AI service returned an empty answer. Please try again." }, 502, origin);
    }
    return json({ reply: reply.trim().slice(0, 8_000) }, 200, origin);
  } catch (error) {
    console.error(
      "AI gateway request failed",
      error instanceof Error ? error.name : "unknown error",
    );
    return json({ error: "Could not reach the AI service. Try again shortly." }, 502, origin);
  }
});
