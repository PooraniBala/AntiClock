const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, AlignmentType, HeadingLevel, BorderStyle, WidthType,
  ShadingType, VerticalAlign, PageNumber, PageBreak, TableOfContents,
  LevelFormat, ExternalHyperlink
} = require('docx');
const fs = require('fs');

const CONTENT_WIDTH = 9360; // US Letter 8.5" - 2" margins = 6.5" = 9360 DXA
const PAGE_W = 12240;
const PAGE_H = 15840;

const border = { style: BorderStyle.SINGLE, size: 1, color: "CCCCCC" };
const borders = { top: border, bottom: border, left: border, right: border };
const headerBorder = { style: BorderStyle.SINGLE, size: 1, color: "2E4D7B" };
const headerBorders = { top: headerBorder, bottom: headerBorder, left: headerBorder, right: headerBorder };

function cell(text, widthDxa, isHeader = false, colspan = 1) {
  return new TableCell({
    borders: isHeader ? headerBorders : borders,
    width: { size: widthDxa, type: WidthType.DXA },
    columnSpan: colspan,
    shading: isHeader
      ? { fill: "2E4D7B", type: ShadingType.CLEAR }
      : { fill: "FFFFFF", type: ShadingType.CLEAR },
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    verticalAlign: VerticalAlign.CENTER,
    children: [new Paragraph({
      alignment: isHeader ? AlignmentType.CENTER : AlignmentType.LEFT,
      children: [new TextRun({
        text,
        bold: isHeader,
        color: isHeader ? "FFFFFF" : "000000",
        size: isHeader ? 20 : 18,
        font: "Arial"
      })]
    })]
  });
}

function altCell(text, widthDxa, rowIdx) {
  const fill = rowIdx % 2 === 0 ? "F5F7FA" : "FFFFFF";
  return new TableCell({
    borders,
    width: { size: widthDxa, type: WidthType.DXA },
    shading: { fill, type: ShadingType.CLEAR },
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    children: [new Paragraph({
      children: [new TextRun({ text, size: 18, font: "Arial" })]
    })]
  });
}

function statusCell(text, widthDxa, rowIdx) {
  const fill = rowIdx % 2 === 0 ? "F5F7FA" : "FFFFFF";
  let color = "000000";
  if (text === "COMPLETE") color = "1A7A3C";
  else if (text.startsWith("0")) color = "CC0000";
  return new TableCell({
    borders,
    width: { size: widthDxa, type: WidthType.DXA },
    shading: { fill, type: ShadingType.CLEAR },
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text, size: 18, font: "Arial", color, bold: text === "COMPLETE" })]
    })]
  });
}

function h1(text) {
  return new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text, font: "Arial" })] });
}
function h2(text) {
  return new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun({ text, font: "Arial" })] });
}
function h3(text) {
  return new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun({ text, font: "Arial" })] });
}
function para(text, opts = {}) {
  return new Paragraph({ children: [new TextRun({ text, font: "Arial", size: 20, ...opts })] });
}
function bullet(text) {
  return new Paragraph({
    numbering: { reference: "bullets", level: 0 },
    children: [new TextRun({ text, font: "Arial", size: 20 })]
  });
}
function numbered(text) {
  return new Paragraph({
    numbering: { reference: "numbers", level: 0 },
    children: [new TextRun({ text, font: "Arial", size: 20 })]
  });
}
function code(text) {
  return new Paragraph({
    style: "CodeBlock",
    children: [new TextRun({ text, font: "Courier New", size: 18 })]
  });
}
function spacer() {
  return new Paragraph({ children: [new TextRun("")] });
}

// Stack table
function stackTable() {
  const rows_data = [
    ["Frontend", "React 18 SPA (Vite + TypeScript), React Router, TanStack Query, Tailwind + DaisyUI (lemonade theme, brand #507d2a), react-hook-form + Zod, Recharts"],
    ["Backend", "Python + FastAPI (async REST), layered router -> service -> repository pattern, Pydantic I/O"],
    ["ORM / DB", "Prisma Client Python (prisma-client-py) + PostgreSQL"],
    ["Auth", "JWT in httpOnly cookies, 2FA (TOTP), RBAC (field + record level)"],
    ["Validation", "Pydantic models (API edge) + Zod schemas (frontend forms)"],
    ["Testing", "pytest + httpx/ASGI (API), Vitest + React Testing Library (web), test PostgreSQL DB"],
    ["Infra", "Docker + docker-compose, GitHub Actions CI/CD, FastAPI OpenAPI (/docs), structlog logging"],
  ];
  const COL1 = 2000, COL2 = 7360;
  return new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [COL1, COL2],
    rows: [
      new TableRow({
        tableHeader: true,
        children: [cell("Layer", COL1, true), cell("Technology", COL2, true)]
      }),
      ...rows_data.map((r, i) => new TableRow({
        children: [altCell(r[0], COL1, i), altCell(r[1], COL2, i)]
      }))
    ]
  });
}

// Epic progress table
function epicTable() {
  const epics = [
    ["1", "EPIC-PLAT", "Platform & Infrastructure", "§2.3, §5.6", "12", "12", "COMPLETE"],
    ["2", "EPIC-DB", "Database & Schema", "§2.3, §3, §8", "16", "16", "COMPLETE"],
    ["3", "EPIC-AUTH", "Authentication & Access", "§5.2, AD-001", "10", "10", "COMPLETE"],
    ["4", "EPIC-LEAD", "Lead Management", "§3.1, LM-001/2/3", "16", "13", "3 open"],
    ["5", "EPIC-CONT", "Contact Management", "§3.2.1, CO-001/2", "11", "8", "3 open"],
    ["6", "EPIC-ACCT", "Account Management", "§3.2.2, AC-001/2", "12", "10", "2 open"],
    ["7", "EPIC-PIPE", "Opportunity & Pipeline", "§3.3, PL-001/2/3", "16", "10", "6 open"],
    ["8", "EPIC-ACTV", "Activity & Task Mgmt", "§3.4", "12", "8", "4 open"],
    ["9", "EPIC-TICK", "Service Ticketing", "§3.5.1, TK-001", "11", "9", "2 open"],
    ["10", "EPIC-SLA", "SLA Management", "§3.5.2, TK-002", "11", "9", "2 open"],
    ["11", "EPIC-KB", "Knowledge Base", "§3.5.3, TK-003", "11", "10", "1 open"],
    ["12", "EPIC-INTG", "Integration Framework", "§6", "12", "10", "2 open"],
    ["13", "EPIC-PROJ", "Project & Delivery", "§3.6, PR-001/2", "15", "14", "1 open"],
    ["14", "EPIC-CONTR", "Contract & Renewal", "§3.7, CT-001", "13", "12", "1 open"],
    ["15", "EPIC-INV", "Invoicing & Revenue", "§3.8, IN-001/2", "13", "12", "1 open"],
    ["16", "EPIC-CAMP", "Marketing & Campaigns", "§3.9, MK-001", "13", "12", "1 open"],
    ["17", "EPIC-ANLY", "Analytics & Reporting", "§9, AN-001/2", "14", "13", "1 open"],
    ["18", "EPIC-COMM", "Communication & Collab", "§3.10", "12", "11", "1 open"],
    ["19", "EPIC-ADMN", "Admin & Configuration", "AD-001/2, §7.2", "11", "11", "COMPLETE"],
    ["20", "EPIC-DATA", "Data Management", "§8", "9", "9", "COMPLETE"],
    ["21", "EPIC-NFR", "Non-Functional & Hardening", "§5, §7.3", "10", "10", "COMPLETE"],
    ["22", "EPIC-VERIFY", "UAT, Go-Live & SRS Verify", "§11", "6", "6", "COMPLETE"],
  ];
  const C = [500, 1200, 2200, 1400, 900, 900, 1260];
  return new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: C,
    rows: [
      new TableRow({
        tableHeader: true,
        children: ["#", "Epic Key", "Epic Name", "SRS Ref", "Total", "Done", "Status"]
          .map((h, i) => cell(h, C[i], true))
      }),
      ...epics.map((r, i) => new TableRow({
        children: [
          altCell(r[0], C[0], i),
          altCell(r[1], C[1], i),
          altCell(r[2], C[2], i),
          altCell(r[3], C[3], i),
          altCell(r[4], C[4], i),
          altCell(r[5], C[5], i),
          statusCell(r[6], C[6], i),
        ]
      }))
    ]
  });
}

// Remaining tickets table
function remainingTable() {
  const tickets = [
    ["LEAD-13", "UI: Lead Kanban board", "Lead Management"],
    ["LEAD-14", "UI: Lead detail + score panel", "Lead Management"],
    ["LEAD-15", "Lead Seed/fixtures", "Lead Management"],
    ["LEAD-16", "CHECK — Lead module-wide", "Lead Management"],
    ["CONT-9", "UI: Interaction timeline component", "Contact Management"],
    ["CONT-10", "Contact Seed/fixtures", "Contact Management"],
    ["CONT-11", "CHECK — Contact module-wide", "Contact Management"],
    ["ACCT-11", "UI: Account 360 view", "Account Management"],
    ["ACCT-12", "CHECK — Account module-wide", "Account Management"],
    ["PIPE-8", "Proposal/quote generation + approval workflow", "Pipeline"],
    ["PIPE-9", "Proposal email send + tracking + versioning", "Pipeline"],
    ["PIPE-11", "UI: Kanban board", "Pipeline"],
    ["PIPE-14", "UI: Deal detail timeline", "Pipeline"],
    ["PIPE-15", "UI: Proposal builder", "Pipeline"],
    ["PIPE-16", "CHECK — Pipeline module-wide", "Pipeline"],
    ["ACTV-5", "Calendar feed", "Activity & Tasks"],
    ["ACTV-8", "UI: Activity feed", "Activity & Tasks"],
    ["ACTV-10", "UI: Calendar view", "Activity & Tasks"],
    ["ACTV-11", "UI: Log Activity & New Task modals", "Activity & Tasks"],
    ["ACTV-12", "CHECK — Activity module-wide", "Activity & Tasks"],
    ["TICK-9", "UI: Ticket detail", "Ticketing"],
    ["TICK-10", "Ticket Seed/fixtures", "Ticketing"],
    ["TICK-11", "CHECK — Ticketing module-wide", "Ticketing"],
    ["SLA-10", "UI: SLA compliance report view", "SLA Management"],
    ["SLA-11", "CHECK — SLA module-wide", "SLA Management"],
    ["KB-11", "CHECK — KB module-wide", "Knowledge Base"],
    ["INTG-12", "CHECK — Integrations module-wide", "Integrations"],
    ["PROJ-15", "CHECK — Project module-wide", "Project Delivery"],
    ["CONTR-13", "CHECK — Contract module-wide", "Contracts"],
    ["INV-13", "CHECK — Invoicing module-wide", "Invoicing"],
    ["CAMP-13", "CHECK — Campaign module-wide", "Campaigns"],
    ["ANLY-14", "CHECK — Analytics module-wide", "Analytics"],
    ["COMM-12", "CHECK — Comms module-wide", "Communications"],
  ];
  const C = [1200, 4560, 2400, 1200];
  return new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: C,
    rows: [
      new TableRow({
        tableHeader: true,
        children: ["Ticket ID", "Title", "Epic", "Type"].map((h, i) => cell(h, C[i], true))
      }),
      ...tickets.map((r, i) => {
        const type = r[0].includes("CHECK") || r[1].includes("CHECK") ? "CHECK" : r[1].startsWith("UI:") ? "UI" : r[1].includes("Seed") ? "Seed" : "Feature";
        return new TableRow({
          children: [altCell(r[0], C[0], i), altCell(r[1], C[1], i), altCell(r[2], C[2], i), altCell(type, C[3], i)]
        });
      })
    ]
  });
}

// Parallel groups table
function parallelTable() {
  const groups = [
    ["Group 4", "LEAD, CONT, ACCT, PIPE, ACTV", "AUTH complete", "5 agents", "160 min -> 40 min"],
    ["Group 5", "TICK, SLA, KB", "All Group 4 complete", "3 agents", "90 min -> 35 min"],
    ["Group 7", "PROJ, CONTR, INV", "INTG complete", "3 agents", "105 min -> 40 min"],
    ["Group 8", "CAMP, ANLY, COMM", "All Group 7 complete", "3 agents", "100 min -> 45 min"],
  ];
  const C = [1200, 2500, 2200, 1260, 2200];
  return new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: C,
    rows: [
      new TableRow({
        tableHeader: true,
        children: ["Group", "Epics (Parallel)", "Prerequisite", "Sessions", "Time Savings"]
          .map((h, i) => cell(h, C[i], true))
      }),
      ...groups.map((r, i) => new TableRow({
        children: r.map((v, j) => altCell(v, C[j], i))
      }))
    ]
  });
}

const doc = new Document({
  numbering: {
    config: [
      {
        reference: "bullets",
        levels: [{
          level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 720, hanging: 360 } } }
        }]
      },
      {
        reference: "numbers",
        levels: [{
          level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT,
          style: { paragraph: { indent: { left: 720, hanging: 360 } } }
        }]
      },
    ]
  },
  styles: {
    default: {
      document: { run: { font: "Arial", size: 20 } }
    },
    paragraphStyles: [
      {
        id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 36, bold: true, font: "Arial", color: "2E4D7B" },
        paragraph: { spacing: { before: 360, after: 180 }, outlineLevel: 0,
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "2E4D7B", space: 1 } } }
      },
      {
        id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 28, bold: true, font: "Arial", color: "1A3A6B" },
        paragraph: { spacing: { before: 240, after: 120 }, outlineLevel: 1 }
      },
      {
        id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true,
        run: { size: 24, bold: true, font: "Arial", color: "2C5F8A" },
        paragraph: { spacing: { before: 180, after: 60 }, outlineLevel: 2 }
      },
      {
        id: "CodeBlock", name: "Code Block", basedOn: "Normal", next: "Normal",
        run: { font: "Courier New", size: 18, color: "2C3E50" },
        paragraph: {
          spacing: { before: 0, after: 0 },
          shading: { fill: "F4F4F4", type: ShadingType.CLEAR },
          indent: { left: 360 }
        }
      }
    ]
  },
  sections: [
    // ─── TITLE PAGE ───
    {
      properties: {
        page: {
          size: { width: PAGE_W, height: PAGE_H },
          margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }
        }
      },
      children: [
        spacer(), spacer(), spacer(), spacer(),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: "CRM APPLICATION", font: "Arial", size: 56, bold: true, color: "2E4D7B" })]
        }),
        spacer(),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: "Implementation Guide", font: "Arial", size: 40, color: "1A3A6B" })]
        }),
        spacer(), spacer(),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          border: { top: { style: BorderStyle.SINGLE, size: 4, color: "2E4D7B" }, bottom: { style: BorderStyle.SINGLE, size: 4, color: "2E4D7B" } },
          children: [new TextRun({ text: "Internal CRM for Indian IT Services Company", font: "Arial", size: 24, color: "555555", italics: true })]
        }),
        spacer(), spacer(), spacer(),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: "Version 1.0", font: "Arial", size: 24, bold: true, color: "333333" })]
        }),
        spacer(),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: "Date: 2026-06-13", font: "Arial", size: 22, color: "555555" })]
        }),
        spacer(),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: "Repository: PooraniBala/AntiClock", font: "Arial", size: 22, color: "555555" })]
        }),
        spacer(), spacer(), spacer(), spacer(),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: "SRS v1.0 | 22 Epics | 266 Tickets", font: "Arial", size: 20, color: "777777" })]
        }),
        new Paragraph({ children: [new PageBreak()] }),

        // ─── TABLE OF CONTENTS ───
        new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: "Table of Contents", font: "Arial" })] }),
        new TableOfContents("Table of Contents", { hyperlink: true, headingStyleRange: "1-3" }),
        new Paragraph({ children: [new PageBreak()] }),

        // ─── SECTION 1 ───
        h1("1. Project Overview"),
        para("This document provides the complete implementation guide for the CRM application built for an internal Indian IT services company. It covers the full customer lifecycle from lead capture to invoicing, project delivery, and analytics."),
        spacer(),
        bullet("Product: Internal CRM for Indian IT Services Company"),
        bullet("SRS Version: v1.0 (authoritative requirements source)"),
        bullet("Currency/Notation: Indian (Rs, Lakhs/L, Crores/Cr)"),
        bullet("Build Status: 22 Epics / 266 Tickets — implementation in progress"),
        spacer(),
        h2("Functional Modules"),
        bullet("Lead capture & qualification"),
        bullet("Contacts & Account management"),
        bullet("Sales pipeline & opportunity tracking"),
        bullet("Activity & task management"),
        bullet("Support ticketing, SLAs & knowledge base"),
        bullet("Project delivery & Jira integration"),
        bullet("Contracts, invoicing & revenue recognition"),
        bullet("Marketing campaigns & analytics"),
        bullet("Communication & collaboration"),
        bullet("Admin, configuration & RBAC"),
        spacer(),

        // ─── SECTION 2 ───
        h1("2. Technology Stack"),
        para("The CRM uses a modern full-stack architecture combining a React SPA frontend with a FastAPI Python backend, Prisma ORM, and PostgreSQL database."),
        spacer(),
        stackTable(),
        spacer(),
        h2("Data Flow"),
        para("React SPA  ->  FastAPI REST (router -> service -> repository)  ->  Prisma Client Python  ->  PostgreSQL"),
        para("Responses are unwrapped from a standard envelope { data, error, meta } on the client."),
        spacer(),

        // ─── SECTION 3 ───
        h1("3. Repository Layout"),
        para("The project follows a monorepo structure using pnpm workspaces:"),
        spacer(),
        code("crm/"),
        code("├── apps/"),
        code("│   ├── api/                      # FastAPI service"),
        code("│   │   ├── app/"),
        code("│   │   │   ├── main.py"),
        code("│   │   │   ├── core/             # config, security, logging"),
        code("│   │   │   ├── db/               # prisma client wrapper"),
        code("│   │   │   ├── middleware/"),
        code("│   │   │   └── modules/<mod>/    # router.py, service.py, schemas.py, repository.py"),
        code("│   │   ├── prisma/               # schema.prisma, migrations/, seed.py"),
        code("│   │   └── tests/                # pytest (unit + integration)"),
        code("│   └── web/                      # React SPA"),
        code("│       └── src/"),
        code("│           ├── features/<mod>/   # pages, components, hooks, api"),
        code("│           ├── components/       # ui/, layout/, charts/"),
        code("│           ├── lib/              # apiClient.ts, auth.ts, cn.ts"),
        code("│           └── routes.tsx"),
        code("├── packages/shared/              # TS types + Zod; enums mirrored to Python"),
        code("├── docker-compose.yml"),
        code("└── .github/workflows/ci.yml"),
        spacer(),

        // ─── SECTION 4 ───
        h1("4. Build Order & Dependency Map"),
        para("Epics must be built in dependency order. Epics inside brackets can run in parallel using separate agent sessions:"),
        spacer(),
        para("PLAT -> DB -> AUTH -> [LEAD, CONT, ACCT, PIPE, ACTV] -> [TICK, SLA, KB] -> INTG -> [PROJ, CONTR, INV] -> [CAMP, ANLY, COMM] -> ADMN -> DATA -> NFR -> VERIFY", { bold: false }),
        spacer(),
        h2("Sequential Phases"),
        numbered("Phase 1 — Sequential Bootstrap: EPIC-PLAT, EPIC-DB, EPIC-AUTH"),
        numbered("Phase 2 — Group 4 Parallel (5 sessions): LEAD, CONT, ACCT, PIPE, ACTV"),
        numbered("Phase 3 — Group 5 Parallel (3 sessions): TICK, SLA, KB"),
        numbered("Phase 4 — Sequential: EPIC-INTG"),
        numbered("Phase 5 — Group 7 Parallel (3 sessions): PROJ, CONTR, INV"),
        numbered("Phase 6 — Group 8 Parallel (3 sessions): CAMP, ANLY, COMM"),
        numbered("Phase 7 — Sequential Finish: ADMN, DATA, NFR, VERIFY"),
        spacer(),

        // ─── SECTION 5 ───
        h1("5. Epic Overview & Progress"),
        para("The following table shows all 22 epics with their current completion status as of 2026-06-13:"),
        spacer(),
        epicTable(),
        spacer(),
        para("Note: EPIC-SEED (Dummy/Demo Data, 17 tickets) is ON HOLD and excluded from the main build flow.", { italics: true, color: "888888", size: 18 }),
        spacer(),

        // ─── SECTION 6 ───
        h1("6. Remaining Tickets"),
        para("The following tickets are still open across 15 epics. Most are CHECK (module verification) tickets, UI components, or seed/fixture tickets:"),
        spacer(),
        remainingTable(),
        spacer(),
        h2("How to Implement Remaining Tickets"),
        para("Use the epic-implementer agent to implement any remaining ticket:"),
        spacer(),
        code("# Single ticket"),
        code("Implement LEAD-13"),
        spacer(),
        code("# Full epic (all remaining tickets in an epic)"),
        code("Implement EPIC-LEAD"),
        spacer(),

        // ─── SECTION 7 ───
        h1("7. Coding Conventions"),
        h2("Python (Backend)"),
        bullet("snake_case module names and variables"),
        bullet("Type hints everywhere — no untyped functions"),
        bullet("Async services — all service methods are async"),
        bullet("No bare except — always catch specific exception types"),
        bullet("Pydantic models for all request/response I/O"),
        spacer(),
        h2("API Standards"),
        bullet("Response envelope: always { \"data\": ..., \"error\": ..., \"meta\": ... }"),
        bullet("Status codes: 200/201 success, 422 validation error, 401/403 auth, 404 not found"),
        bullet("Validate every request with Pydantic before touching Prisma"),
        bullet("RBAC enforced + audit log written on every mutation"),
        spacer(),
        h2("Frontend (TypeScript / React)"),
        bullet("kebab-case file names (e.g., lead-list-page.tsx)"),
        bullet("PascalCase named exports — no default exports from component files"),
        bullet("Hooks prefixed useXxx (e.g., useLeads, useCreateLead)"),
        bullet("Zod schemas suffixed Schema (e.g., leadSchema, contactSchema)"),
        bullet("Tailwind + DaisyUI lemonade theme only — no inline style={{}} except dynamic values"),
        bullet("cn() helper (clsx + tailwind-merge) for conditional classes"),
        bullet("No barrel index.ts files — import from specific path"),
        bullet("Mobile-first responsive (sm:, md:, lg:) — no horizontal scroll"),
        spacer(),
        h2("Testing"),
        bullet("Coverage >= 80% on services, routers, and features — CI fails below 80%"),
        bullet("No snapshot tests — test behavior, not implementation"),
        bullet("API integration tests use real test PostgreSQL DB (migrate/seed/truncate between tests)"),
        bullet("React component tests use React Testing Library — test behavior, not implementation"),
        spacer(),

        // ─── SECTION 8 ───
        h1("8. Definition of Done"),
        para("Every ticket must meet ALL of the following before being marked complete:"),
        spacer(),
        bullet("Code is typed; lint + typecheck pass"),
        bullet("Pydantic validation present; {data,error,meta} envelope; correct status codes"),
        bullet("Unit tests written and passing; module coverage >= 80%"),
        bullet("RBAC enforced where applicable; audit log written on mutations"),
        bullet("OpenAPI /docs reflects new/changed endpoints"),
        bullet("No regressions: pytest + vitest green in CI"),
        bullet("PROGRESS.md ticked; committed as <ID>: <summary>"),
        spacer(),

        // ─── SECTION 9 ───
        h1("9. Security Requirements"),
        para("Security requirements are non-negotiable (SRS §5.2):"),
        spacer(),
        bullet("RBAC with field-level and record-level permissions on every protected route"),
        bullet("2FA (TOTP) enrollment enforced; JWT in httpOnly + SameSite cookies"),
        bullet("30-minute session timeout with refresh tokens"),
        bullet("Encrypt at rest (AES-256) / in transit (TLS 1.3)"),
        bullet("Encrypt all integration tokens stored in the vault"),
        bullet("Audit log on all data modifications, logins, and admin actions"),
        bullet("OWASP Top 10 mitigations applied throughout"),
        bullet("No secrets in code — all via environment variables"),
        bullet("Parameterized/ORM queries only — guard the custom report builder especially"),
        spacer(),

        // ─── SECTION 10 ───
        h1("10. How to Implement a Ticket"),
        h2("6-Step Implementation Loop"),
        numbered("Pick the next ticket whose Depends on is satisfied (check PROGRESS.md)"),
        numbered("Orient — read the ticket file + scan repo; plan without writing code"),
        numbered("Convert to CRISP prompt (Context/Role/Instructions/Style/Parameters) and implement"),
        numbered("Write unit tests for the ticket's Acceptance Criteria"),
        numbered("Run tests: pytest (backend) / vitest (frontend) — do not advance until green"),
        numbered("Tick [x] in PROGRESS.md; auto-commit hook fires with git commit <ID>: <summary>"),
        spacer(),
        h2("Agent Commands"),
        para("The epic-implementer agent (claude-sonnet-4-6) handles implementation:"),
        spacer(),
        code("# Implement a single ticket"),
        code("Implement LEAD-13"),
        spacer(),
        code("# Implement a full epic (all tickets + CHECK)"),
        code("Implement EPIC-LEAD"),
        spacer(),
        h2("Ticket File Location"),
        code("tickets/<prefix>/<TICKET-ID>.md"),
        code("Example: tickets/lead/LEAD-13.md"),
        spacer(),

        // ─── SECTION 11 ───
        h1("11. Parallel Agent Strategy"),
        para("Parallel agents reduce total build time by ~53% (from ~15 hours to ~7 hours wall-clock). Each agent runs in an isolated git worktree."),
        spacer(),
        parallelTable(),
        spacer(),
        h2("Merge Strategy"),
        bullet("After each group completes, merge all worktree branches into main"),
        bullet("PROGRESS.md is the only file with merge conflicts — always accept [x] over [ ]"),
        bullet("No code conflicts expected — each epic touches different module folders"),
        spacer(),
        h2("Key Rules"),
        bullet("Never start the next group until all agents in the current group finish"),
        bullet("Each agent self-checks prerequisites on start — reports BLOCKED if not ready"),
        bullet("isolation: worktree keeps main branch clean until you manually merge"),
        spacer(),

        // ─── SECTION 12 ───
        h1("12. MCP Server Configuration"),
        h2("GitHub MCP"),
        bullet("Server: @modelcontextprotocol/server-github"),
        bullet("Status: Connected"),
        bullet("Repository: PooraniBala/AntiClock"),
        bullet("Token: GITHUB_PERSONAL_ACCESS_TOKEN (environment variable)"),
        bullet("Capabilities: repos, issues, PRs, commits, branches, code search"),
        spacer(),
        h2("PostgreSQL MCP"),
        bullet("Server: @modelcontextprotocol/server-postgres"),
        bullet("Status: Not connected (missing POSTGRES_CONNECTION_STRING)"),
        bullet("Purpose: Read-only access to inspect tables, verify migrations, debug queries"),
        bullet("To activate: set POSTGRES_CONNECTION_STRING=postgresql://USER:PASS@localhost:5432/crm_dev"),
        spacer(),
        h2("Adding PostgreSQL MCP"),
        code("claude mcp add postgres -e POSTGRES_CONNECTION_STRING=postgresql://USER:PASS@localhost:5432/crm_dev -- npx -y @modelcontextprotocol/server-postgres"),
        spacer(),

        // ─── SECTION 13 ───
        h1("13. Scope Boundaries"),
        para("The following are explicitly OUT OF SCOPE for Phase 1 (SRS §7.3 and §3):"),
        spacer(),
        bullet("Native mobile app (iOS/Android) — Phase-2 only; Phase 1 is responsive web only"),
        bullet("Building 3rd-party tools — the CRM integrates with them, not rebuilds them"),
        bullet("Features beyond SRS §3 functional modules — requires explicit scope-change sign-off"),
        bullet("Multi-tenant SaaS isolation — single-org deployment assumption"),
        spacer(),
        h2("Integration Partners (Integrate, Not Build)"),
        bullet("Email: Gmail / Outlook"),
        bullet("Messaging: Slack / Microsoft Teams"),
        bullet("Project: Jira / Azure DevOps"),
        bullet("Accounting: Zoho Books / QuickBooks"),
        bullet("eSignature: DocuSign / Zoho Sign"),
        bullet("Email Marketing: Mailchimp / SendGrid"),
        bullet("Calendar: Google Calendar / Outlook Calendar"),
        bullet("SMS/Telephony: Twilio / MSG91"),
        spacer(),

        // ─── SECTION 14 ───
        h1("14. Key Reference Files"),
        spacer(),
        (() => {
          const refs = [
            ["CLAUDE.md", "Standing project rulebook — stack, conventions, scope, workflow"],
            ["PROGRESS.md", "Master checklist — tick [x] per completed ticket; fires auto-commit hook"],
            ["AGENT-CONTEXT.md", "Slim 80-line context loaded by epic-implementer agents"],
            ["EPIC-ROADMAP.md", "Build order with all 22 epics and ticket counts"],
            ["HOW-TO-IMPLEMENT.md", "Step-by-step implementation playbook with CRISP templates"],
            ["CRM_IMPLEMENTATION_TASKS.md", "Full JIRA backlog with all epic ticket definitions"],
            ["WORKFLOW.md", "Complete agent workflow: phases, hooks, auto-commit, auto-review"],
            ["PARALLEL-AGENTS.md", "Guide to running parallel agent groups for faster implementation"],
            ["SPEC.md", "Template for writing new feature specs (scope changes only)"],
            ["tickets/epic-*.md", "Full epic files — all ticket definitions per epic"],
            ["tickets/<prefix>/<ID>.md", "Individual ticket file loaded per implementation"],
          ];
          const C = [2800, 6560];
          return new Table({
            width: { size: CONTENT_WIDTH, type: WidthType.DXA },
            columnWidths: C,
            rows: [
              new TableRow({ tableHeader: true, children: [cell("File", C[0], true), cell("Purpose", C[1], true)] }),
              ...refs.map((r, i) => new TableRow({ children: [altCell(r[0], C[0], i), altCell(r[1], C[1], i)] }))
            ]
          });
        })(),
        spacer(), spacer(),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [new TextRun({ text: "--- End of CRM Implementation Guide v1.0 ---", font: "Arial", size: 18, color: "999999", italics: true })]
        }),
      ],
      headers: {
        default: new Header({
          children: [new Paragraph({
            alignment: AlignmentType.RIGHT,
            border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "2E4D7B", space: 1 } },
            children: [new TextRun({ text: "CRM Application — Implementation Guide v1.0", font: "Arial", size: 18, color: "2E4D7B" })]
          })]
        })
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            border: { top: { style: BorderStyle.SINGLE, size: 4, color: "CCCCCC", space: 1 } },
            children: [
              new TextRun({ text: "Page ", font: "Arial", size: 18, color: "888888" }),
              new TextRun({ children: [PageNumber.CURRENT], font: "Arial", size: 18, color: "888888" }),
              new TextRun({ text: " of ", font: "Arial", size: 18, color: "888888" }),
              new TextRun({ children: [PageNumber.TOTAL_PAGES], font: "Arial", size: 18, color: "888888" }),
            ]
          })]
        })
      }
    }
  ]
});

Packer.toBuffer(doc).then(buffer => {
  fs.writeFileSync("C:\\Poorani\\Learning\\AI-driven developement\\AntiClock\\repo\\Documents\\Claude\\CRM_Implementation_Guide.docx", buffer);
  console.log("SUCCESS: CRM_Implementation_Guide.docx created");
}).catch(err => {
  console.error("ERROR:", err.message);
  process.exit(1);
});
