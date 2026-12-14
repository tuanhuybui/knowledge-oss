# Dependency maintenance

The dependency lockfiles record the versions verified by the CI pipeline. Use Node.js 22 and run:

```sh
npm ci
npm ci --prefix backend
npm ci --prefix frontend
npm run lint --prefix backend
npm run lint --prefix frontend
npm run build
npm test --prefix backend
npm audit --prefix backend --audit-level=high
npm audit --prefix frontend --audit-level=high
```

The following narrowly scoped npm overrides address advisories whose fixed versions are outside the current transitive dependency constraints:

- Backend: `qs@6.16.3` (Express/body-parser query handling).
- Backend: `tsx` uses `esbuild@0.28.1` (development toolchain).
- Frontend: `@tailwindcss/typography` uses `postcss-selector-parser@6.1.5`.

Remove each override when the upstream dependency adopts a safe version, after re-running installation, lint, build, tests and audits. The esbuild upgrade was additionally exercised with a tsx smoke test. The package upgrade from Nodemailer 8 to 10 is a major update; verify SMTP/OAuth configuration in a separate test instance before enabling mail.

An npm audit result of zero known advisories is not a guarantee of complete security. Review new advisories, third-party packages and application authorization independently; keep optional guest workspaces, real payments and domain automation disabled until fully tested.
