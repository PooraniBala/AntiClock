> **Epic context:** EPIC-ACTV · Activity & Task Management

### ACTV-9 · Story · UI: Task board
- **Points:** 2 **Depends on:** ACTV-7
- **AC:** [ ] task list/board w/ priority + status.
- **Unit Tests:** [ ] status change.

## Implementation corrections (found during local testing)
- **No data loaded**: API URL bug (see ACTV-7) — fixed prefix to `/api/v1/tasks`.
- **"Add Task" redirected to dashboard**: routes were missing — added `/activities/new` and `/activities/:id/edit` in `routes.tsx`.
- **Task board rewrite**: replaced placeholder with full `TasksPage` — KPI strip (Total / In Progress / Completed / Overdue), status filter tabs (ALL / OPEN / IN_PROGRESS / COMPLETED), full table with overdue detection (red row + "OVERDUE" badge), Complete/Edit/Delete actions per row.
- **TaskFormPage created** (`features/activities/pages/TaskFormPage.tsx`): new file for create + edit — priority radio cards (URGENT/HIGH/MEDIUM/LOW), `datetime-local` dueAt, task preview sidebar, header toolbar via `useSetHeaderActions`.