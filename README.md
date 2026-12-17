# OLJ Cover Letter Assistant

An AI-powered career application assistant built specifically for **OnlineJobs.ph**, powered by the **Google Gemini API** (`@google/genai`).

## Prerequisites & Supported Environment

- **Node.js `>= 22.0.0`** (pinned in `.nvmrc` as `22` and declared in `package.json` `"engines"`).
  - Required by `@google/genai@3.10.0` (`>=22.0.0`) and for native global Web Crypto (`globalThis.crypto.subtle`) and `fetch` behavior across both server and test environments.
  - On server startup, `checkNodeRuntimeVersion()` logs a clear warning if an older Node.js runtime is detected.

## Core Capabilities

1. **AI Job Posting Analysis Engine**: Extracts mandatory, preferred, optional, and unclear requirements, software, schedule/timezone, compensation, ambiguities/red flags, and structured application instructions (categorized as `Cover Letter`, `Separate Application Response`, `Attachment or Formatting`, or `Suspicious or Irrelevant`).
2. **Evidence-Based Candidate Matching Engine**: Classifies each requirement (`Directly demonstrated experience`, `Transferable experience`, `Relevant education or training`, `No established evidence`, `Potential qualification gap`) with exact profile citations and a transparent weighted scoring model (**Mandatory 60%**, **Preferred 30%**, **Optional 10%**, dynamically re-normalized across present requirement categories, with distinct handling for `No established evidence` vs. `Potential qualification gap`).
3. **Unverified vs. Assessed Candidate Proficiency**: Supports `'Not Assessed'` alongside `'Basic'`, `'Intermediate'`, and `'Advanced'` so unverified skills and training are never auto-promoted into established professional proficiency.
4. **3-Alternative Cover Letter Generation**: Generates three distinct drafts per job (`Version A: Best Overall`, `Version B: Short & Direct`, `Version C: Stronger Persuasion`) while preserving manually edited alternatives and checking application instruction compliance.
5. **Full-Context AI Writing Assistant**: Refines the active draft using the job posting, job analysis, match results, profile, and conversation history, with one-click **Undo Revision** snapshots.
6. **Independent Quality & Factual Audit**: Audits cover letters across 8 dimensions and verifies every factual claim (`Verified`, `Partially Supported`, `Unsupported`, `Potentially Misleading`). Deterministic server-side audit guards prevent marking a draft `Ready for Human Review` whenever unsupported, misleading, or partially supported claims exist, when claim verifications are missing, or when instruction compliance falls below threshold.
7. **Honest Application Strategy Advisor**: Evaluates whether a role is worth applying for, strongest advantages, biggest disadvantages, difficult requirements, mismatches, and interview prep.
8. **Race-Safe Autosave, Provenance & Stale-Response Prevention**:
   - **Operation-Specific SHA-256 Fingerprints**: Captures immutable Web Crypto SHA-256 fingerprints over canonicalized inputs for each operation (`Analyze`, `Match`, `Generate`, `Revise`, `Evaluate`, `Strategy`) — including candidate profile validation during `Analyze` (since it computes candidate matching) — while ignoring unrelated UI state or metadata (`status`, `jobPostingUrl`, timestamps).
   - **Unified Profile Versioning & Result Invalidation**: Tracks `profileRevision` and `profileFingerprint` across qualification-relevant profile changes. Both profile saves and profile resets share a single `applyProfileChangeAndInvalidate` workflow that marks affected AI results (`Current` → `Outdated`), preserves historical cover letters/analyses, persists all affected records safely, and surfaces persistence errors. Legacy IndexedDB records without provenance are migrated with `"Provenance unavailable — review recommended."`.
   - **IndexedDB Persistence**: 700ms debounced autosaving awaiting full IndexedDB transaction completion (`tx.oncomplete`), JSON backup export/import, and `.txt`/`.docx`/clipboard export.

## Security & Reliability Architecture

- **Server-Side API Key**: Prefers `GEMINI_API_KEY` in server `.env`. Any optional session key entered in AI Settings is kept in React memory for the current browser session only—never saved to `localStorage`, IndexedDB, or JSON exports.
- **Client-Side Gemini Cancellation & Exact-Once Concurrency Accounting**: Connects `AbortController`/`AbortSignal` to `@google/genai` `models.generateContent({ config: { abortSignal } })` and Express client disconnect events (`req.on('aborted')` / `res.on('close')`), releasing concurrency slots (`MAX_CONCURRENT_AI_REQUESTS`) at most once and only after the underlying provider promise settles. **Important limitation**: per `@google/genai` SDK documentation, `AbortSignal` provides client-side / transport-level cancellation only and does **not** guarantee cancellation of server-side Gemini processing or associated billing once Google's backend has accepted the request.
- **CORS Allowlist & Same-Origin Production Support**: Configurable `ALLOWED_ORIGINS` (defaults to local Vite/Express origins) with same-origin `Origin`/`Host` matching in production, `1mb` JSON payload cap, security headers, and centralized error handling that redacts credentials and stack traces.
- **Bounded Rate Limiting & Reverse-Proxy Handling**: Configurable per-IP rate limiting (`AI_RATE_LIMIT_MAX`, `AI_RATE_LIMIT_WINDOW_MS`) with bounded IP tracking and periodic stale-entry pruning, plus `GEMINI_TIMEOUT_MS` (default `120000`ms). `TRUST_PROXY=false` by default so spoofed `X-Forwarded-For` headers cannot bypass rate limiting; set `TRUST_PROXY=true` only behind a trusted reverse proxy.
- **4-Tier Prompt Trust Boundaries**: Separates Tier 1/2 trusted system and operation instructions from Tier 3 (`UNTRUSTED_USER_PROVIDED_DATA`) and Tier 4 (`UNTRUSTED_AI_GENERATED_REFERENCE_DATA`) structured JSON envelopes with angle-bracket escaping (`&lt;` / `&gt;`).
- **Public Deployment Note**: For multi-user or public internet deployment (versus a private local deployment), add user authentication (e.g., OAuth/JWT session middleware), per-user rate limiting, shared Redis-backed concurrency/rate stores, `TRUST_PROXY=true` (if behind a proxy), and HTTPS termination before exposing `/api/ai/*` publicly.

## Environment Variables

See `.env.example` for all supported configuration variables:

- `GEMINI_API_KEY`: Server-side Google Gemini API key.
- `GEMINI_MODEL`: Default Gemini model name (default `gemini-4-hydrogen`).
- `PORT`: Express server port (default `3001`).
- `ALLOWED_ORIGINS`: Comma-separated CORS allowlist (defaults to local Vite and Express origins).
- `AI_RATE_LIMIT_MAX`: Maximum `/api/ai/*` requests per window per IP (default `30`).
- `AI_RATE_LIMIT_WINDOW_MS`: Rate-limit window in milliseconds (default `60000`).
- `MAX_CONCURRENT_AI_REQUESTS`: Maximum concurrent in-flight Gemini calls (default `4`).
- `GEMINI_TIMEOUT_MS`: Per-request Gemini API timeout in milliseconds (default `120000`).
- `TRUST_PROXY`: Set to `true` only when deployed behind a trusted reverse proxy (default `false`).

## Quick Start

1. Ensure Node.js 22+ is active (`nvm use` with `.nvmrc`).
2. Install dependencies:
   ```bash
   npm ci
   ```
3. Configure environment variables:
   ```bash
   cp .env.example .env
   # Set GEMINI_API_KEY=your_key_here
   ```
4. Run in development mode:
   ```bash
   npm run dev
   ```
5. Build and run in production mode:
   ```bash
   npm run build
   npm start
   ```
6. Verify typecheck, tests, and build:
   ```bash
   npm run typecheck
   npm test
   npm run build
   ```

## Running in GitHub (Actions & Codespaces)

- **GitHub Actions CI (`.github/workflows/ci.yml`)**: On every push or pull request, runs `npm ci`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e` (Playwright Chromium browser E2E suite against the built production server) on Node.js 22 from `.nvmrc`.
- **GitHub Codespaces (`.devcontainer/devcontainer.json`)**: Launches a Node.js 22 container, runs `npm ci`, and forwards ports `3001` and `5173`. Set `GEMINI_API_KEY` as a GitHub Codespaces Secret (or in `.env`, which is excluded by `.gitignore`) to enable live Gemini API calls.
