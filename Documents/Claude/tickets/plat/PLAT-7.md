> **Epic context:** EPIC-PLAT · Platform & Infrastructure

### PLAT-7 · Task · App shell (Sidebar/Header/PageShell) + UI kit
- **Points:** 3 **SRS:** §7.1/§7.2 **Depends on:** PLAT-4
- **Description:** Port mockups: fixed sidebar, header (bell + avatar→/profile), `PageShell`; DaisyUI UI primitives (Button/Card/Badge/Table/Modal/Input/Select/Tabs); theme toggle; no horizontal scroll.
- **Acceptance Criteria:** [ ] Pages wrap in `PageShell`; consistent header/sidebar; theme persists.
- **Unit Tests:** [ ] Header renders bell+avatar link; [ ] theme toggle persists to storage.
- **DoD:** Global DoD + AC.

## Implementation corrections (found during local testing)
- **Logout missing**: Header avatar was a plain `<Link to="/profile">` — no logout. Rewrote to a `<button>` with dropdown (outside-click via `useRef`), "My Profile" link, and red "Log Out" button calling `logout()` then `navigate('/login')`.
- **Header toolbar injection pattern**: established `HeaderActionsContext` with `useSetHeaderActions(jsx, deps)` — pages inject search + action buttons into the fixed header bar; cleanup `setActions(null)` on unmount. All form and list pages use this pattern.
- **External form submit**: form pages use `id="entity-form"` + header button `type="submit" form="entity-form"` so the save button lives in the header while triggering the form's `onSubmit`.