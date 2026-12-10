// Campus AI assistant Supabase Edge Function.
// Required secrets: AI_GATEWAY_URL, AI_GATEWAY_API_KEY, AI_MODEL.
// Optional standard Supabase secrets: SUPABASE_URL, SUPABASE_ANON_KEY.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const authorization = request.headers.get("Authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!match) return json({ error: "Sign in to use the assistant." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!supabaseUrl || !supabaseKey) return json({ error: "Assistant authentication is not configured." }, 503);

  try {
    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${match[1]}` },
    });
    if (!authResponse.ok) return json({ error: "Your session is invalid or expired. Sign in again." }, 401);
  } catch {
    return json({ error: "Could not validate your session." }, 503);
  }

  const gatewayUrl = Deno.env.get("AI_GATEWAY_URL");
  const gatewayKey = Deno.env.get("AI_GATEWAY_API_KEY");
  const model = Deno.env.get("AI_MODEL");
  if (!gatewayUrl || !gatewayKey || !model) {
    return json({ error: "AI provider is not configured. Contact the app administrator." }, 503);
  }

  let message: unknown;
  try {
    const body = await request.json();
    message = body?.message;
  } catch {
    return json({ error: "Request body must be valid JSON." }, 400);
  }
  if (typeof message !== "string" || !message.trim() || message.length > 1000) {
    return json({ error: "Enter a question of 1–1000 characters." }, 400);
  }

  let parsedGatewayUrl: URL;
  try {
    parsedGatewayUrl = new URL(gatewayUrl);
  } catch {
    return json({ error: "AI provider URL is not configured correctly." }, 503);
  }
  if (parsedGatewayUrl.protocol !== "https:") {
    return json({ error: "AI provider must use HTTPS." }, 503);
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
              "You are Campus, a helpful assistant for a school information app. Answer general school and app-navigation questions clearly and briefly. App sections are Overview, My classes, Assignments, Attendance, Grades, Schedule, Directory, and Resources. Do not claim to access student records, grades, balances, or private data; the app has not supplied any personal-record context. Never ask for passwords, verification codes, or payment credentials. For official policies, emergencies, account access, or private records, direct the user to their school office or administrator. If you do not know a school-specific fact, say so instead of inventing it.",
          },
          { role: "user", content: message.trim() },
        ],
      }),
    });

    if (!upstream.ok) {
      console.error("AI gateway returned status", upstream.status);
      return json({ error: "The AI service could not answer right now. Try again shortly." }, 502);
    }
    const result = await upstream.json();
    const reply = result?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) {
      return json({ error: "The AI service returned an empty answer. Please try again." }, 502);
    }
    return json({ reply: reply.trim() });
  } catch (error) {
    console.error("AI gateway request failed", error instanceof Error ? error.message : "unknown error");
    return json({ error: "Could not reach the AI service. Try again shortly." }, 502);
  }
});
