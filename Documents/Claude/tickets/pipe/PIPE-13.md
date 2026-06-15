> **Epic context:** EPIC-PIPE · Opportunity & Sales Pipeline

### PIPE-13 · Story · UI: Deal form
- **Points:** 3 **SRS:** PL-001 **Depends on:** PIPE-10
- **Description:** mirror `form-04-deal.html` (basics, stage pills, probability, team); Cancel→pipeline.
- **AC:** [ ] persists.
- **Unit Tests:** [ ] validation; [ ] submit.

## Implementation corrections (found during local testing)
- **Form layout didn't match mockup**: rewrote `OpportunityFormPage.tsx` matching `form-04-deal.html` — stage pills with `activeStage` state that auto-sets probability via `setValue`; animated SVG win-probability ring in sidebar (`strokeDasharray/strokeDashoffset`).
- **Validation error on save**: backend expects `{title, value, stageId, closeDate (ISO), accountId}`. UI-only fields (serviceType, pipelineType, competitors, description, probability) were being sent — now destructured out before POST.
- **Stage auto-probability**: clicking a stage pill calls `setValue("probability", stage.prob)` so the sidebar ring updates live.