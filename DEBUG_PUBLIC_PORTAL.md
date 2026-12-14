# Public portal troubleshooting

Use a local instance and synthetic data only. A published project's portal can be tested with the example URL `http://localhost:5173/#p=demo-project`. The backend API normally runs on port 3000.

1. Confirm the project exists and is intentionally published.
2. Verify the slug matches the published project.
3. Check the browser's Network panel for the metadata and bundle requests.
4. For a password-protected project, verify that metadata contains no private documentation and the bundle and chat remain inaccessible before successful authentication.
5. Test with a second account and an unauthenticated browser.

Before sharing a bug report, redact authorization headers, cookies, access tokens, credentials, personal data and document contents. Never share a database dump or a full localStorage listing.
