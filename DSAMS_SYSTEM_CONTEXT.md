# DSAMS System Context

This document captures the readable project information supplied from `dsams-source.zip` so development can continue from this repository. It is a project context/reference file, not a replacement for the full extracted source tree.

## Architecture

- Lovable-managed TanStack Start application using React 19, TypeScript, Tailwind CSS, Vite, and Nitro.
- The DSAMS application is kept as a standalone static page at `public/dsams.html` and is displayed in an iframe at `/_authenticated/app` behind sign-in.
- Supabase is used for authentication and persistence. Browser configuration uses the Supabase project URL and publishable key from environment variables.
- User-specific application state is persisted in PostgreSQL table `public.dsams_app_state`.
- Do not commit `.env` values. Lovable manages secrets and database migrations; database schema changes should be requested through Lovable rather than editing `drizzle/` directly.
- Avoid rewriting published Git history because commits on the connected branch synchronize back to Lovable.

## Supplied project files

The supplied information identified these files and folders:

```text
.env
.gitignore
.prettierignore
.prettierrc
AGENTS.md
bun.lock
bunfig.toml
components.json
drizzle.config.ts
drizzle/schema.ts
drizzle/migrations/
  0000_create_dsams_app_state.sql
  0001_fix_dsams_app_state_policy_performance.sql
  meta/_journal.json
  meta/0000_snapshot.json
  meta/0001_snapshot.json
package.json
README.md
public/dsams.html
public/favicon.ico
public/robots.txt
src/ (application source; not included in the readable text supplied here)
vite.config.ts
vitest.config.ts
tsconfig.json
eslint.config.js
```

The archive also contains binary assets and a lockfile. The archive's application source files were not included as readable text in the conversation, so inspect/upload those files before attempting detailed application refactors.

## Environment template

The original `.env` values were supplied in chat. Do not copy those values into a committed file. Use a placeholder template instead:

```dotenv
SUPABASE_PROJECT_ID="your-project-id"
SUPABASE_PUBLISHABLE_KEY="your-publishable-key"
SUPABASE_URL="https://your-project.supabase.co"
VITE_SUPABASE_PROJECT_ID="your-project-id"
VITE_SUPABASE_PUBLISHABLE_KEY="your-publishable-key"
VITE_SUPABASE_URL="https://your-project.supabase.co"
```

`VITE_` variables are exposed to browser code, so only public configuration belongs there. Never put a Supabase service-role key or other secret in client-side environment variables.

## Database migration: initial state table

```sql
CREATE TABLE public.dsams_app_state (
  user_id uuid NOT NULL,
  state_key text NOT NULL,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, state_key)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.dsams_app_state TO authenticated;
GRANT ALL ON public.dsams_app_state TO service_role;

ALTER TABLE public.dsams_app_state ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can read their app data"
  ON public.dsams_app_state FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Owners can save their app data"
  ON public.dsams_app_state FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Owners can update their app data"
  ON public.dsams_app_state FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "Owners can delete their app data"
  ON public.dsams_app_state FOR DELETE TO authenticated
  USING (user_id = auth.uid());
```

## Database migration: optimized RLS policies

The second migration replaces each direct `auth.uid()` reference with a scalar subquery so the identity function can be evaluated once per statement:

```sql
DROP POLICY "Owners can read their app data" ON public.dsams_app_state;
DROP POLICY "Owners can save their app data" ON public.dsams_app_state;
DROP POLICY "Owners can update their app data" ON public.dsams_app_state;
DROP POLICY "Owners can delete their app data" ON public.dsams_app_state;

CREATE POLICY "Owners can read their app data"
  ON public.dsams_app_state FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Owners can save their app data"
  ON public.dsams_app_state FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Owners can update their app data"
  ON public.dsams_app_state FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Owners can delete their app data"
  ON public.dsams_app_state FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);
```

## Tooling and scripts

- Package scripts: `dev` (`vite dev`), `build` (`vite build`), `build:dev` (`vite build --mode development`), `preview`, `lint` (`eslint .`), `format` (`prettier --write .`), `test` (`vitest run`), and `test:watch` (`vitest`).
- Test setup: Vitest + jsdom, with tests included from `src/**/*.{test,spec}.{ts,tsx}` and setup at `src/test/setup.ts`.
- TypeScript is strict, targets ES2022, uses bundler module resolution, and defines `@/*` as `src/*`.
- Formatting: Prettier, 100-column width, semicolons, double quotes, trailing commas.
- `bunfig.toml` enables a 24-hour minimum release age for package versions, with an explicit allowlist of Lovable packages.
- Vite uses `@lovable.dev/vite-tanstack-config`. Its comments caution against duplicating included plugins, manually setting SSR externals, or adding compression.
- Drizzle config reads `LOVABLE_DB_MIGRATION_URL`; Lovable's project instructions say not to edit generated schema or migration files by hand.

## Development notes

1. Start by obtaining the actual `src/` files and the contents of `public/dsams.html`; the context above does not contain their implementation.
2. Keep the existing authenticated iframe architecture unless a deliberate migration plan is approved.
3. Keep user-owned state isolated by `user_id` and preserve RLS on every persistence path.
4. Add or update tests alongside behavior changes, then run `bun run lint`, `bun run test`, and `bun run build` in the local project.
5. Keep credentials out of commits. Use local `.env` or Lovable-managed secrets and track only a placeholder `.env.example` if needed.

## Lovable project instructions captured from `AGENTS.md`

- Do not edit `drizzle/` or `supabase/migrations/`; ask Lovable to make database schema changes.
- Do not edit generated files.
- Keep model calls on Lovable's gateway and keep `LOVABLE_API_KEY` out of browser code.
- Do not commit secret values.
- The DSAMS app is `public/dsams.html`, displayed in an iframe at `/_authenticated/app` behind sign-in to keep the uploaded single-file app intact.
