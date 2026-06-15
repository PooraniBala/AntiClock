> **Epic context:** EPIC-TICK · Service Ticketing

### TICK-8 · Story · UI: Ticket form
- **Points:** 3 **SRS:** TK-001 **Depends on:** TICK-6, KB-4
- **Description:** mirror `form-05-ticket.html` (P1–P4 cards w/ SLA times, category, KB suggestions, attachments); Cancel→queue.
- **AC:** [ ] persists; shows KB suggestions.
- **Unit Tests:** [ ] validation; [ ] suggestion fetch.

## Implementation corrections (found during local testing)
- **Form layout didn't match mockup**: rewrote `TicketFormPage.tsx` matching `form-05-ticket.html` — category as 4 clickable radio cards (Incident / Service Request / Change Request / Problem), priority P1–P4 cards with colour labels (red/orange/amber/green), channel pill toggles (Email/Phone/Chat/Portal/Walk-in).
- **SLA Preview sidebar**: computes response/resolution times based on selected priority and displays them live.
- **UI-only field**: `category` added to Zod schema for display only, destructured out before POST — API receives `{title, description, channel, priority}`.
- **Validation error**: backend didn't accept category enum value — removed from payload, keeping it as local UI selection only.