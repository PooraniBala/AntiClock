# Claude Code Features — CRM Project

> Last updated: 2026-06-13

This file documents every Claude Code feature used in this project — what it is, where it lives,
how it is configured, and what it does at runtime.

---

## 1. CLAUDE.md — Session Rulebook

**File:** `CLAUDE.md`
**What:** Auto-loaded by Claude Code at the start of every session in this repo. No manual priming needed.
**Contains:** Stack, architecture, coding conventions, security rules, scope boundaries, backlog map, Definition of Done, build order, and — since the post-implementation phase — three mandatory process rules:
- **Local verification after every epic**: start the app, smoke-test API + UI before marking done.
- **Seed immediately after migration**: `python seed.py` must run right after `prisma migrate deploy`.
- **Post-implementation fixes go into the ticket**: bugs found after `[x]` append a `## Post-implementation fixes` section to `tickets/<prefix>/<ID>.md`.

---

## 2. AGENT-CONTEXT.md — Slim Context File

**File:** `AGENT-CONTEXT.md`
**What:** 80-line condensed context loaded by every agent via `initialPrompt` instead of reading the full `CLAUDE.md` (≈83% token saving per ticket).
**Contains:** Stack, repo layout, conventions (non-negotiable), Frontend UI patterns, DoD checklist, CRISP mapping table, build order.
**Frontend UI patterns section (added post-implementation):** Documents the patterns established during runtime testing — `HeaderActionsContext` toolbar injection, Vite proxy URL format (`/api/v1/` prefix), external form submit via `form="entity-form"`, two-column form layout with shared CSS constants, UI-only field stripping, edit-mode `reset()` pattern, 401 interceptor.

---

## 3. Subagents

**Directory:** `.claude/agents/`
**Count:** 18 agents (17 implementers + 1 reviewer)

### How subagents work
Each `.md` file in `.claude/agents/` defines a named agent with YAML frontmatter (name, description, model, tools, flags) followed by its system prompt. When invoked by name or via the `Agent` tool, Claude Code spins up a fresh context with those settings.

### 3a. Base implementer — `epic-implementer`

| Property | Value |
|---|---|
| **File** | `.claude/agents/epic-implementer.md` |
| **Model** | `claude-sonnet-4-6` |
| **maxTurns** | 80 |
| **isolation** | worktree |
| **Tools** | Read, Write, Edit, Glob, Grep, Bash |
| **Invoked by** | `Implement EPIC-<KEY>` · `Implement <TICKET-ID>` |

**What it does:** Implements any epic or single ticket except AUTH and NFR. Runs in a throwaway git worktree (main stays clean until tests pass). Auto-loads `AGENT-CONTEXT.md` + `PROGRESS.md` via `initialPrompt`. Reads the relevant HTML mockup before building any React UI (step 2b). Fires deep reasoning for complex tickets (scoring engines, builders, schedulers). Ticks `PROGRESS.md` on completion, which triggers the auto-commit hook.

**Do NOT use for:** `AUTH-*` or `NFR-*` tickets — use the dedicated agents below.

---

### 3b. Parallel group implementers (15 module agents)

All share: `model: claude-sonnet-4-6`, `maxTurns: 80`, same tools as base implementer.
Each is scoped to one epic only and carries a description explaining which parallel group it belongs to.

| Agent file | Epic | Parallel group |
|---|---|---|
| `epic-implementer-lead.md` | EPIC-LEAD | Group 4 (with CONT, ACCT, PIPE, ACTV) |
| `epic-implementer-cont.md` | EPIC-CONT | Group 4 |
| `epic-implementer-acct.md` | EPIC-ACCT | Group 4 |
| `epic-implementer-pipe.md` | EPIC-PIPE | Group 4 |
| `epic-implementer-actv.md` | EPIC-ACTV | Group 4 |
| `epic-implementer-tick.md` | EPIC-TICK | Group 5 (with SLA, KB) |
| `epic-implementer-sla.md` | EPIC-SLA | Group 5 |
| `epic-implementer-kb.md` | EPIC-KB | Group 5 |
| `epic-implementer-proj.md` | EPIC-PROJ | Group 7 (with CONTR, INV) |
| `epic-implementer-contr.md` | EPIC-CONTR | Group 7 |
| `epic-implementer-inv.md` | EPIC-INV | Group 7 |
| `epic-implementer-camp.md` | EPIC-CAMP | Group 8 (with ANLY, COMM) |
| `epic-implementer-anly.md` | EPIC-ANLY | Group 8 |
| `epic-implementer-comm.md` | EPIC-COMM | Group 8 |

**Why separate agents per epic?** Enables true parallelism — within each group, all agents start simultaneously with no shared context or state. Each resolves its own dependencies independently.

---

### 3c. Security agent — `epic-implementer-auth`

| Property | Value |
|---|---|
| **File** | `.claude/agents/epic-implementer-auth.md` |
| **Model** | `claude-sonnet-4-6` |
| **effort** | `high` |
| **maxTurns** | 80 |
| **isolation** | worktree |

**What it does:** Handles EPIC-AUTH only. `effort: high` enables deep API-level reasoning for security-critical code. Enforces non-negotiable AUTH rules: JWT in httpOnly+SameSite cookies, bcrypt ≥ 12 rounds, TOTP on every login, RBAC deny-first tests, audit log assertions on every mutation. Deep reasoning gate fires on every AUTH ticket regardless of complexity.

---

### 3d. NFR agent — `epic-implementer-nfr`

| Property | Value |
|---|---|
| **File** | `.claude/agents/epic-implementer-nfr.md` |
| **Model** | `claude-sonnet-4-6` |
| **effort** | `high` |
| **maxTurns** | 80 |
| **isolation** | worktree |

**What it does:** Handles EPIC-NFR only. `effort: high` for deep reasoning on performance, scalability, and accessibility. Enforces: p95 < 200 ms API response, FCP < 3 s, `EXPLAIN ANALYZE` on heavy queries, axe-core WCAG 2.1 AA, PII encryption verified, pagination on all list endpoints with > 100 rows.

---

### 3e. Reviewer — `crm-reviewer`

| Property | Value |
|---|---|
| **File** | `.claude/agents/crm-reviewer.md` |
| **Model** | `claude-haiku-4-5-20251001` |
| **background** | `true` |
| **permissionMode** | `acceptEdits` |
| **disallowedTools** | `[Edit, MultiEdit]` |
| **Tools** | Read, Write, Grep, Glob, Bash |
| **Invoked by** | Auto-fires via PostToolUse hook on every `PROGRESS.md` save · Manually: `review the last commit` |

**What it does:** Reviews the HEAD diff for: correctness/bugs, security (Pydantic validation, RBAC enforced, no injection, audit log on mutations), `{data,error,meta}` envelope + correct HTTP codes, conventions (snake_case Python, PascalCase components, typed, layered), test coverage ≥ 80%, SRS traceability. Appends a numbered `## Review #N` verdict to `reports/review-findings.md`. Always logs even on PASS.

**Key flags:**
- `background: true` — runs non-blocking; implementer continues immediately after commit.
- `permissionMode: acceptEdits` — can write to the review log without prompting for approval.
- `disallowedTools: [Edit, MultiEdit]` — permanently blocked from modifying any source file; advisory only.

---

## 4. Permissions

**File:** `.claude/settings.json`

### Allow list
```
pytest*, vitest*, npx vitest*, python -m pytest*
git status*, git log*, git diff*, git show*
git add*, git commit*, git push*, git rev-parse*, git config*, git remote*, git branch*
powershell*
```

### Deny list (hard blocks)
```
rm*, rmdir*, del*, rd *
git reset --hard*, git push --force*, git push -f*
git clean*, git checkout -- *, git restore*, git branch -D*, git rebase*
drop table*, truncate*, delete from*
prisma db push --force-reset*, prisma migrate reset*
```

**Why:** Agents can run tests, read git state, stage and commit — but cannot delete files, force-reset history, wipe the DB, or destroy branch history. Push is allowed so the auto-commit hook can sync to remote after each ticket.

---

## 5. Hooks

### 5a. PreToolUse — schema.prisma guard

| Property | Value |
|---|---|
| **Config** | `.claude/settings.json` → `PreToolUse` |
| **Hook file** | `.claude/hooks/guard-schema-prisma.ps1` |
| **Matcher** | `Edit \| Write \| MultiEdit` (every file write) |
| **Trigger** | Any attempt to write `schema.prisma` |

**What it does:** Intercepts every file-write tool call. If the target path contains `schema.prisma` (and is not inside `prisma/migrations/`), it reads `PROGRESS.md` and checks whether EPIC-DB is currently in progress. If not, it blocks the write with a clear message: "schema.prisma may only be edited during EPIC-DB." Fails open on PS1 error — a hook bug never silently blocks legitimate work.

**Why:** Prevents accidental schema changes outside the DB epic, which would break migrations and diverge from the official schema.

---

### 5b. PostToolUse — auto-commit

| Property | Value |
|---|---|
| **Config** | `.claude/settings.json` → `PostToolUse` |
| **Hook file** | `.claude/hooks/commit-on-task-complete.ps1` |
| **Matcher** | `Edit(**/PROGRESS.md) \| Write(**/PROGRESS.md)` |
| **Timeout** | 60 s |

**What it does:**
1. Reads a `git diff HEAD -- PROGRESS.md` to find newly-ticked `[x]` lines.
2. Extracts the ticket ID(s) from those lines (e.g. `LEAD-6`).
3. Looks up the ticket title from the same line.
4. Runs `git add -A`, checks that something is actually staged (exits cleanly if nothing to commit).
5. Commits as: `LEAD-6: UI: Lead create/edit form [auto]`
6. **Auto-pushes to `origin/<branch>`** if a remote named `origin` is configured — no hardcoded URL. If no remote, logs "No remote configured — commit is local only."

**Why:** One ticket = one commit, produced automatically. The agent never writes `git commit` in its tool calls. The `[auto]` suffix lets the reviewer hook identify auto-commits vs manual ones.

---

### 5c. PostToolUse — inline reviewer agent

| Property | Value |
|---|---|
| **Config** | `.claude/settings.json` → `PostToolUse` (same matcher block as auto-commit) |
| **Type** | `agent` (inline, no separate file needed) |
| **Model** | `claude-haiku-4-5-20251001` |
| **Matcher** | `Edit(**/PROGRESS.md) \| Write(**/PROGRESS.md)` |
| **Timeout** | 180 s |

**What it does:** Fires immediately after the auto-commit lands. Spins up `crm-reviewer` as an inline agent — checks `git status`, confirms the latest commit ends `[auto]`, reads the HEAD diff + ticket AC, produces a PASS / CHANGES-NEEDED verdict, and appends it as `## Review #N · <timestamp> · <hash> · <ticket>` to `reports/review-findings.md`. Runs in background (non-blocking). Full reviewer prompt is embedded directly in `settings.json` rather than in a separate agent file — this avoids a file-read on every trigger.

---

## 6. MCP Servers

**File:** `.mcp.json`

| Server | Purpose | Auth |
|---|---|---|
| `postgres` | Read-only DB access — inspect schema/data during dev, EPIC-DB verification, debugging | `${POSTGRES_CONNECTION_STRING}` env var |
| `github` | Repo access — issues, PRs, commits, file content for the commit-per-ticket workflow | `${GITHUB_PERSONAL_ACCESS_TOKEN}` env var |

**Important:** `.mcp.json` uses `${ENV_VAR}` placeholders — no secrets are hardcoded. Set the real values as environment variables. See `MCP-SETUP.md` for setup steps. Activate with `/mcp` to approve the servers.

`"enableAllProjectMcpServers": true` in `settings.json` means MCP servers defined in `.mcp.json` are auto-available to all project agents without per-agent opt-in.

---

## 7. Per-ticket files

**Directory:** `tickets/<prefix>/<TICKET-ID>.md` (e.g. `tickets/lead/LEAD-6.md`)
**What:** One file per ticket — 8–15 lines: epic context, title, points, SRS ref, dependencies, description, Acceptance Criteria (checkboxes), Unit Tests (checkboxes), DoD.
**How used:** Agents load only the one ticket being implemented via an explicit `Read` call — not the full epic file or backlog. Keeps each agent run focused and token-efficient.

**Post-implementation fixes pattern (added):** When a bug or UI mismatch is found and fixed after a ticket is already ticked, a `## Post-implementation fixes & changes (runtime)` section is appended to the ticket file. This makes each ticket a complete record of what was built AND what was corrected. If no ticket covers the fix, a new ticket file is created.

**Tickets updated with fixes in this session:**
`PLAT-7`, `AUTH-5`, `DB-14`, `LEAD-12`, `CONT-8`, `ACCT-10`, `PIPE-13`, `ACTV-7`, `ACTV-9`, `TICK-8`, `PROJ-12`, `CONTR-9`, `INV-9`, `CAMP-10`

---

## 8. PROGRESS.md — Master Checklist

**File:** `PROGRESS.md`
**What:** Single source of truth — 266 tickets across 22 epics. Each ticket has a `[ ]` / `[x]` checkbox.
**Current state:** 266/266 tickets complete, 22/22 epics complete.
**How used:**
- Agents tick `[x]` when a ticket's AC + tests pass → triggers auto-commit hook.
- Dependency checks: agents read this file to confirm upstream tickets are done before starting.
- The hook reads `git diff HEAD -- PROGRESS.md` to detect new `[x]` lines and extract the ticket ID for the commit message.

---

## 9. Parallel agents workflow

**File:** `PARALLEL-AGENTS.md` · `EPIC-ROADMAP.md`
**What:** The build order groups epics into parallel waves. Within each wave, dedicated per-epic agents run simultaneously — no shared state, no context cross-contamination.

```
Wave 1:  PLAT (base)
Wave 2:  DB
Wave 3:  AUTH (effort: high)
Wave 4:  LEAD + CONT + ACCT + PIPE + ACTV  ← 5 agents in parallel
Wave 5:  TICK + SLA + KB                   ← 3 agents in parallel
Wave 6:  INTG (email)
Wave 7:  PROJ + CONTR + INV                ← 3 agents in parallel
Wave 8:  CAMP + ANLY + COMM                ← 3 agents in parallel
Wave 9:  ADMN
Wave 10: DATA
Wave 11: NFR (effort: high)
Wave 12: VERIFY
```

---

## 10. Agent invocation reference

### Full epic
```
Implement EPIC-LEAD      →  epic-implementer-lead   (parallel group 4)
Implement EPIC-AUTH      →  epic-implementer-auth   (effort: high)
Implement EPIC-NFR       →  epic-implementer-nfr    (effort: high)
```

### Single ticket
```
Implement LEAD-6         →  epic-implementer (or epic-implementer-lead)
Implement AUTH-3         →  epic-implementer-auth   (effort: high)
Implement NFR-2          →  epic-implementer-nfr    (effort: high)
```

### Manual review
```
review the last commit   →  crm-reviewer            (also auto-fires via hook)
```

---

## 11. Available — Not Yet Used

### Custom slash commands
**How:** Add `.claude/commands/<name>.md`
Suggested commands:
- `/crm:next` — find next unblocked ticket in PROGRESS.md
- `/crm:status` — summary of completed vs remaining
- `/crm:unblock` — list tickets blocked by incomplete dependencies

### Stop hooks
**How:** Add `"Stop"` hook in `.claude/settings.json`
Fires when an agent finishes its run — use for desktop notifications or auto-open coverage report.

### `mcpServers` frontmatter per agent
**How:** Add `mcpServers: [postgres]` to individual agent frontmatter
Scope MCP access per agent — give implementer live DB access, keep reviewer read-only.

### `memory` frontmatter
**How:** Add `memory:` scope to agent frontmatter
Restrict implementer agents to project memory files only, preventing cross-project bleed.

### `color` frontmatter
**How:** Add `color: green` to implementer agents, `color: orange` to reviewer
Visual distinction in the Claude Code UI.

### Task budget
**How:** `output_config: {task_budget: {type: "tokens", total: N}}` — Opus 4.8+ only
Hard token ceiling per epic run. Requires upgrading from `claude-sonnet-4-6` to Opus 4.8+.
