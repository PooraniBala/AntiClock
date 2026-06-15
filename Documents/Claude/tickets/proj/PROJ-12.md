> **Epic context:** EPIC-PROJ · Project & Delivery Management

### PROJ-12 · Story · UI: Project form
- **Points:** 3 **SRS:** PR-001 **Depends on:** PROJ-10
- **Description:** mirror `form-06-project.html` (basics, timeline/budget, team chips, dynamic milestones, Jira toggle); Cancel→list.
- **AC:** [ ] persists incl. milestones.
- **Unit Tests:** [ ] dynamic milestone rows; [ ] submit.

## Implementation corrections (found during local testing)
- **Form layout didn't match mockup**: rewrote `ProjectFormPage.tsx` matching `form-06-project.html` — three sections (Project Information, Timeline & Budget, Team & Stakeholders) + project preview sidebar with duration calculation (`Math.round((endDate − startDate) / 86400000)` days) and status colour badge.
- **UI-only fields**: `projectType`, `clientPoc`, `effortDays` stripped before POST; API receives `{name, status, startDate, endDate, budget, accountId, managerId, description}`.
- **Validation error**: extra fields caused Pydantic 422 — fixed by destructuring them out of payload.