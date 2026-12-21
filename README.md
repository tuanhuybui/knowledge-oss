# Knowledge

[![Validate changes](https://github.com/tuanhuybui/knowledge-oss/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/tuanhuybui/knowledge-oss/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A self-hostable document knowledge base and AI-assisted documentation workspace. Knowledge helps teams turn PDFs, Word documents and text files into searchable, structured documentation, publish knowledge portals, and ask questions grounded in their own material.

The project focuses on making knowledge management and retrieval-augmented generation (RAG) accessible to small teams, educators and independent developers without having to build a document ingestion pipeline from scratch.

## Features

- Import PDF, DOCX, TXT and Markdown files.
- Organize sources into workspaces and hierarchical documentation.
- Generate and edit AI-assisted documentation in English or Vietnamese.
- Retrieve relevant document chunks using vector similarity and stream conversational answers.
- Publish customizable knowledge portals and embed a chat widget on other sites.
- Sign in with Supabase Auth; the backend manages workspace access and guest usage.

Knowledge is under active development. Features such as public publishing, custom domains, guest access and payments require careful security configuration and testing. Do not use a development installation for confidential documents or real payments.

## Architecture

| Layer | Implementation |
| --- | --- |
| Web application | React, TypeScript, Vite |
| API | Node.js, Express, TypeScript |
| Authentication and data | Supabase Auth, PostgreSQL, pgvector |
| AI | Google Gemini for generation; OpenAI embeddings |
| Document processing | pdf-parse, pdf-lib and Mammoth |
| Deployment | Node.js or Docker; optional reverse proxy |

```text
Browser / knowledge portal
        |
        v
Express API ---- AI generation / embeddings providers
        |
        v
Supabase Auth + PostgreSQL / pgvector
```

The browser receives only the Supabase publishable/anon key. Privileged database credentials and provider keys belong on the server. Document text may be sent to configured AI providers; self-hosting does not itself guarantee local-only processing or zero data retention.

## Getting started

### Requirements

- Node.js 22 and npm
- A dedicated Supabase development project with pgvector
- A Gemini API key and OpenAI API key

### Local development

```bash
git clone https://github.com/tuanhuybui/knowledge-oss.git
cd knowledge-oss
cp .env.example .env
npm ci
npm ci --prefix backend
npm ci --prefix frontend
npm run dev
```

Before starting the application, fill in your own credentials in the ignored root `.env` file. Follow [SUPABASE_SETUP.md](SUPABASE_SETUP.md) to initialize a dedicated database and check permissions. This schema is for fresh installations, not existing production databases. Never point development at an existing production database.

Open the local Vite URL (normally http://localhost:5173). The local backend listens on port 3000, and the development proxy forwards `/api` requests to it.

### Configuration

See [`.env.example`](.env.example) for the environment variables. All `VITE_*` variables are public browser configuration; never place a provider secret, service-role key, or administrator credential there. Optional mail, domain provisioning, payment and cron features are not needed for basic development.

```bash
npm run build
npm run lint --prefix backend
npm run lint --prefix frontend
npm test --prefix backend
npm start
```

For a local container deployment, configure the root `.env` and run `docker compose up --build`. Configure your own HTTPS reverse proxy and hosting settings for external access; do not expose an unreviewed instance directly to the internet.

## Pro Deployment Pack

Knowledge OSS is free and MIT-licensed. If you want to self-host it with fewer
surprises, the optional **Pro Deployment Pack** ($49, one-time) adds a step-by-step
deployment guide (local, Docker Compose, VPS behind HTTPS), reviewed environment
templates, Supabase/pgvector setup notes, a production security checklist,
backup/update runbook, troubleshooting notes, 12 months of pack updates, and
30 days of email support for deployment questions.

Get it here: https://buy.polar.sh/polar_cl_66MooyKzSup0Gvmdk38iezGBcZ00ha9yga8mv2wzUeu

The pack is documentation and support around the free code — not a license,
not a hosted service. API keys and usage costs for Gemini, OpenAI, and
Supabase are yours to provide.

## Contributing

Contributions to document parsing, retrieval quality, accessibility, internationalization, test coverage, reproducible setup and security are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Keep issues and examples free of credentials and private documents.

See [SECURITY.md](SECURITY.md) for responsible disclosure and deployment precautions.

## Project status

Knowledge is an early-stage project. The secure default configuration disables guest workspaces/chat, real payments, automated domain provisioning, and private-document image serving. Please review [SECURITY.md](SECURITY.md) before deploying an instance with real documents or payments.

See [CHANGELOG.md](CHANGELOG.md) and [the release checklist](docs/RELEASING.md).

## License

Knowledge is released under the [MIT License](LICENSE).
