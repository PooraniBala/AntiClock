> **Epic context:** EPIC-CONT · Contact Management

### CONT-8 · Story · UI: Contact form
- **Points:** 3 **SRS:** CO-001 **Depends on:** CONT-6
- **Description:** mirror `form-02-contact.html` (personal/work/role tags/comm prefs/linked account/completeness %); Cancel→list.
- **AC:** [ ] create/edit persists.
- **Unit Tests:** [ ] validation; [ ] submit mutation.

## Implementation corrections (found during local testing)
- **Form layout didn't match mockup**: rewrote `ContactFormPage.tsx` as two-column layout matching `form-02-contact.html` — three sections (Identity, Contact Details, Professional Information) + profile preview sidebar showing live initials from watched firstName/lastName.
- **UI-only fields**: salutation, mobile, reportsTo, preferredContact added to Zod schema for display but destructured out before backend POST — API only receives `{firstName, lastName, email, phone, jobTitle, department}`.
- **Edit mode**: `useEffect(() => { if (existing) reset({...}); }, [existing, reset])` pattern to populate form on edit.
- **Save not working**: form submit was disconnected from header button — fixed via `id="entity-form"` + `form="entity-form"` on submit button.