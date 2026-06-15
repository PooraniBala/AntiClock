> **Epic context:** EPIC-ACCT · Account Management

### ACCT-10 · Story · UI: Account form
- **Points:** 3 **SRS:** AC-001 **Depends on:** ACCT-8
- **Description:** mirror `form-03-account.html` (profile, tier radio cards, financials, health); Cancel→list.
- **AC:** [ ] persists.
- **Unit Tests:** [ ] validation; [ ] submit.

## Implementation corrections (found during local testing)
- **Form layout didn't match mockup**: rewrote `AccountFormPage.tsx` matching `form-03-account.html` — Company Details section + Account Tier section with 4 clickable radio cards (STRATEGIC / ENTERPRISE / MID_MARKET / SMB with INR revenue descriptions).
- **UI-only fields**: size (employee count) and city stripped before POST; tier, name, industry, website, phone, annualRevenue sent to API.
- **Tier radio cards**: fully keyboard+click selectable; selected card highlighted with `border-[#507d2a] bg-[#f0faf0]`.