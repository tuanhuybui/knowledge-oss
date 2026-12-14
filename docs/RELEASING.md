# Releasing Knowledge

1. Update `CHANGELOG.md` and the package versions.
2. Run `npm ci`, `npm ci --prefix backend`, and `npm ci --prefix frontend`.
3. Run backend and frontend lint, the production build, backend tests, and `npm audit --audit-level=high` in the root, backend, and frontend.
4. Scan the tree for secrets and personal data before tagging. Never commit `.env` files, credentials, database dumps, or production configuration.
5. Verify a fresh Supabase schema installation and the security checks in `supabase/verify-security.sql` with synthetic data.
6. Tag the release (for example `v0.1.0`) and publish release notes summarizing changes, upgrade steps, and known limitations.
