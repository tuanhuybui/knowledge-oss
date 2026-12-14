# Security policy

## Reporting a vulnerability

Please use GitHub's private vulnerability reporting feature (Security → Report a vulnerability) if it is available for this repository. If it is not enabled, contact the repository maintainer privately via their GitHub profile to arrange a secure reporting channel. Do not publish credentials, document contents, customer information, exploit details or unredacted logs in public issues.

Include the affected version/commit, a concise description, impact, and safe reproduction steps using synthetic data. Please allow time for investigation and remediation before disclosure. Do not test against production instances or accounts without authorization.

## Deployment precautions

- Use a dedicated development database and synthetic data. Apply and verify RLS, table privileges and RPC permissions; service-role credentials bypass RLS and must stay server-side.
- Keep all server credentials in a secret manager or an ignored environment file. Rotate any credentials that appeared in commits or logs. A Git deletion does not remove historical copies.
- Use HTTPS, a trusted reverse proxy, strict request and upload limits, and a tested authentication/authorization model. Configure a project access signing secret and cron secret; never trust a browser-provided client key as a private credential.
- Treat uploaded documents, AI-generated HTML/Markdown, domain configuration and embedded chat content as untrusted. Avoid confidential uploads until access controls have been independently validated.
- Keep dependency lockfiles current and run dependency, secret and source scans before releasing. Audit historical refs, tags, PR attachments, build artifacts and deployment configuration as well as the current branch.
- Do not enable real payment processing until administrator authorization and server-side payment reconciliation are verified.

## Supported versions

No security support or production-readiness guarantee is currently provided. The project is under development; report issues against the latest maintained revision.

Before publication, follow [the release checklist](docs/RELEASING.md); do not publish historical private deployment data.
