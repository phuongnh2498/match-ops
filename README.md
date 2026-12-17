# MatchOps — Agentic 3-Way AP Reconciliation

Open-source 3-way Accounts Payable reconciliation platform (**Purchase Order vs. Signed Delivery Receipt / BOL vs. Vendor Invoice**) built with Next.js, TypeScript, Zod, OpenRouter, Vitest, and MCP.

## Architecture Highlights
- **Untrusted LLM output guard:** Raw vendor emails, POs, and invoices are extracted via OpenRouter with per-request timeouts (`AbortSignal.timeout`), strict **Zod schema validation**, and 1 automatic retry feeding validation errors back to the model.
- **Deterministic financial math:** Language models never calculate variances or approve payouts. All 3-way rules (price overcharges, short-shipped deliveries, `BOX`-vs-`EA` unit traps, unapproved freight/surcharges, duplicate invoices, unapproved SKUs, and arithmetic errors) run in pure, unit-tested TypeScript.
- **Human-in-the-Loop (HITL) workflow:** Clean `$0`-variance packets auto-approve; flagged exceptions route to an operator inbox with verbatim source citations, 1-click Approve/Dispute actions, auto-drafted vendor dispute emails, and an audit log.
- **8-Case Adversarial Eval Suite:** Benchmarks clean precision, price creep, short-ships, unit traps, hidden freight, duplicate invoices, unauthorized SKUs, and OCR glyph typos (`$18S.00`) across both deterministic engine and live LLM runs.
- **Native MCP Server (`mcp/server.mjs`):** Zero-dependency stdio JSON-RPC 2.0 server exposing `list_exceptions`, `reconcile_documents`, and `resolve_exception` for AI agents.

## Quickstart
```bash
cp .env.example .env
# Add your OPENROUTER_API_KEY to .env

npm install
npm test       # Run Vitest unit & deterministic eval suite
npm run dev    # Start web app on http://localhost:3040
npm run mcp    # Start stdio MCP server
```
