> **Epic context:** EPIC-CONTR · Contract & Renewal Management

### CONTR-9 · Story · UI: Contract form
- **Points:** 3 **SRS:** CT-001 **Depends on:** CONTR-7
- **Description:** mirror `form-07-contract.html` (terms, dates, services checklist, signatories, eSign, renewal alert preview); Cancel→list.
- **AC:** [ ] persists.
- **Unit Tests:** [ ] validation; [ ] submit.

## Implementation corrections (found during local testing)
- **Form layout didn't match mockup**: rewrote `ContractFormPage.tsx` matching `form-07-contract.html` — four sections (Contract Details, Financial & Timeline, Renewal Settings, Scope & Terms) + Contract Summary sidebar with live computed renewal alert date.
- **autoRenew toggle**: custom CSS toggle using Tailwind `peer-checked` pattern.
- **Renewal alert date**: `new Date(endDate) - renewalDays * 86400000` displayed in sidebar.
- **UI-only fields**: `contractType`, `billingFrequency` stripped before POST; API receives `{title, accountId, value, startDate, endDate, autoRenew, renewalDays, terms}`.