# Supabase setup

Use a **new, dedicated development project**. Do not execute the fresh schema against an existing production database.

1. Run [supabase/schema.sql](supabase/schema.sql) in the empty project's SQL editor. This creates the tables, indexes, pgvector retrieval, Auth profile trigger and server-only RPCs.
2. Run [supabase/verify-security.sql](supabase/verify-security.sql): expect zero findings and eight tables. Review the Security Advisor.
3. Enable email confirmation in Supabase Auth. Configure Site URL and permitted redirect URLs. Google OAuth is optional.
4. Set the Supabase URL, browser public key and server-only service-role key in your ignored environment file. The application uses browser Supabase Auth and server-side access to application data.
5. Generate independent secrets with `openssl rand -hex 32` for `PROJECT_ACCESS_SECRET`, `INTERNAL_API_KEY` and `CRON_SECRET`. Use a fresh test database and synthetic documents.

The tables have RLS enabled and no direct browser policies. The server role bypasses RLS, so API authorization remains mandatory. Read [Supabase's API security guidance](https://supabase.com/docs/guides/api/securing-your-api).

Existing deployments require separate reviewed migrations, password rotation, data backups and access tests. This fresh schema is not a migration of any production data. Do not enable real payments or experimental domain/guest features before integration tests.
