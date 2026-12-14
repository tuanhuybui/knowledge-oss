# Contributing to Knowledge

Thanks for helping improve Knowledge. Start by discussing significant changes in an issue. For a small fix, use a focused pull request.

## Development

Follow [README.md](README.md) for local setup. Use a separate Supabase project and synthetic fixtures; never use live customer records or production API keys. Install dependencies using the committed lockfiles.

Before opening a PR:

1. Run `npm run lint --prefix backend`, `npm run lint --prefix frontend` and `npm run build`.
2. Explain what changed, why, and how it was verified. Include regression tests for behavior changes where possible.
3. For database or authorization changes, document migrations and test unauthenticated, authenticated, cross-workspace and administrator access separately.
4. Check dependency advisories and review your diff for secrets, personal data and copyrighted material.
5. Avoid committing build output, local environment files, backups, generated documents or production configuration.

For suspected vulnerabilities, use the private reporting process in [SECURITY.md](SECURITY.md), not a public issue. Contributions and redistribution are subject to the license selected by the maintainer.
