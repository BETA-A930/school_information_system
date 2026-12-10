# Campus AI assistant

The dashboard now calls an authenticated Supabase Edge Function for AI answers. The model endpoint is configured server-side and must be OpenAI Chat Completions-compatible. The function validates the user's Supabase access token, limits each prompt to 1,000 characters, sends no student-record data to the model, and keeps provider credentials out of browser code.

## Configure and deploy

1. Choose an AI provider/gateway that offers an HTTPS OpenAI-compatible `/chat/completions` endpoint and configure its URL, secret API key, and model in the Supabase project. Never put the provider key in GitHub or browser code.
2. In the Supabase project, set Edge Function secrets (use your provider's actual endpoint/model):

   ```sh
   supabase secrets set AI_GATEWAY_URL="https://YOUR_PROVIDER/v1/chat/completions" AI_GATEWAY_API_KEY="YOUR_SERVER_SIDE_AI_KEY" AI_MODEL="YOUR_MODEL"
   ```

   Supabase Edge Functions provide `SUPABASE_URL` and `SUPABASE_ANON_KEY` in the hosted environment. If using a local or custom deployment, configure those standard values there as well.
3. Deploy the function:

   ```sh
   supabase functions deploy campus-assistant
   ```

4. Sign in to Campus and try a question in the ✦ assistant. Until deployed and configured, the assistant will report that the AI service is unavailable; it does not silently pretend its local navigation rules are generative AI.

## Security and operations

- Never use the Supabase service-role/secret key as the AI key or expose either key in browser code.
- The function requires a valid signed-in Supabase user and only forwards the question text, not the user's grades, attendance, or other records.
- Configure provider-side spending limits and Supabase function/API rate limits before production use. Review student-data privacy requirements and the provider's data-retention terms before allowing school-specific content.
- This implementation expects a standard OpenAI-compatible JSON response (`choices[0].message.content`). A provider using a different API format needs a small adapter in the function.
