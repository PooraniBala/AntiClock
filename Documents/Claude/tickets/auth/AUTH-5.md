> **Epic context:** EPIC-AUTH · Authentication & Access

### AUTH-5 · Task · Session timeout + refresh
- **Points:** 2 **SRS:** §5.2 **Depends on:** AUTH-2
- **Description:** 30-min inactivity timeout, sliding refresh on activity.
- **Acceptance Criteria:** [ ] Inactive 30m → session invalid; activity extends.
- **Unit Tests:** [ ] timeout boundary with frozen clock.
- **DoD:** Global DoD + AC.

## Implementation corrections (found during local testing)
- **401 on all form saves**: JWT 30-min timeout expired while React state still showed user as logged-in. All protected API calls returned 401; `useMutation` showed "Not authenticated" toast; `useQuery` silently showed empty grids.
- **Fix 1 — interceptor**: Added Axios response interceptor in `apps/web/src/lib/apiClient.ts` — any 401 (outside `/login`) redirects `window.location.href = '/login'`.
- **Fix 2 — dev timeout**: Extended `ACCESS_TOKEN_EXPIRE_MINUTES` from 30 to 480 (8 h) in `apps/api/app/core/config.py` to prevent frequent re-logins during development. Production should remain 30 min.