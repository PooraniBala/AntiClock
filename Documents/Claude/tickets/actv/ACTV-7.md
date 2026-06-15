> **Epic context:** EPIC-ACTV · Activity & Task Management

### ACTV-7 · Task · Frontend hooks
- **Points:** 2 **Depends on:** ACTV-3, ACTV-4
- **AC:** [ ] `useActivities/useTasks/useCalendar/useLogActivity/useCreateTask`.
- **Unit Tests:** [ ] fetch + invalidation.

## Implementation corrections (found during local testing)
- **All activity/task API calls returning 404**: `activitiesApi.ts` used paths `/activities` and `/tasks` without the `/api/v1/` prefix. With `baseURL: '/api'`, requests hit `http://127.0.0.1:8000/activities` (no route) instead of `/api/v1/activities`.
- **Fix**: Changed all 8 API calls to use `/api/v1/activities` and `/api/v1/tasks` — `listActivities`, `logActivity`, `listTasks`, `getTask`, `createTask`, `updateTask`, `deleteTask`, `overdueTask`.
- **Routes missing**: `/activities/new` and `/activities/:id/edit` were not registered in `routes.tsx` — clicking "Add Task" redirected to dashboard via catch-all. Added both routes pointing to new `TaskFormPage`.