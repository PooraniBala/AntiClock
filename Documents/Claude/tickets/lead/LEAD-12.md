> **Epic context:** EPIC-LEAD · Lead Management

### LEAD-12 · Story · UI: Lead create/edit form
- **Points:** 3 **SRS:** LM-001/2/3 **Depends on:** LEAD-10
- **Description:** mirror `form-01-lead.html` (sections + live score + dup check); Cancel→list.
- **AC:** [ ] create/edit persists; score panel updates; dup warning.
- **Unit Tests:** [ ] validation errors; [ ] submit calls mutation; [ ] dup banner.

## Implementation corrections (found during local testing)
- **Form layout didn't match mockup**: rewrote `LeadFormPage.tsx` as a full two-column layout (main sections + sidebar) matching `form-01-lead.html` exactly — shared CSS constants (`FL/INPUT/CARD/SHADOW/SEC`), coloured icon section headers.
- **Theme mismatch**: applied DaisyUI lemonade brand green `#507d2a` throughout; removed default DaisyUI class overrides.
- **Header toolbar**: injected Cancel + Save buttons into header via `useSetHeaderActions`; form uses `id="lead-form"` for external submit.
- **Live score sidebar**: watches form values and updates score ring in real-time using `watch()`.