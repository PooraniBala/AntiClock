> **Epic context:** EPIC-CAMP · Marketing & Campaign Management

### CAMP-10 · Story · UI: Campaign form
- **Points:** 3 **SRS:** MK-001 **Depends on:** CAMP-8
- **Description:** mirror `form-09-campaign.html` (type pills, audience, schedule, budget, health checklist, estimated metrics); Cancel→list.
- **AC:** [ ] persists.
- **Unit Tests:** [ ] validation; [ ] submit.

## Implementation corrections (found during local testing)
- **Form layout didn't match mockup**: rewrote `CampaignFormPage.tsx` matching `form-09-campaign.html` — campaign type as emoji pill buttons (✉️ EMAIL, 💼 LINKEDIN, 🎙️ WEBINAR, 📅 EVENT, 📄 CONTENT, 💬 SMS); three sections (Campaign Details, Schedule, Goals & Budget) + live Campaign Preview sidebar.
- **UI-only fields**: `goal`, `targetLeads`, `targetConversions`, `expectedRevenue` stripped before POST — API receives `{name, type, status, startDate, endDate, budget, description}`.
- **Validation error**: extra goal/metrics fields caused Pydantic 422 — fixed by stripping before submit.