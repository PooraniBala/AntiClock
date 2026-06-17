const BASE = '/api/v1/contacts';

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem('crm_token');
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.message ?? 'Request failed'), { status: res.status, body: data });
  return data as T;
}

export interface ContactSummary {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  designation: string | null;
  status: string;
  accounts: { id: string; name: string; role_tag: string }[];
  created_at: string;
}

export interface ContactDetail extends ContactSummary {
  phone: string | null;
  linkedin_url: string | null;
  timezone: string | null;
  notes: string | null;
  source: string;
  created_by: string;
  updated_at: string;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; total_pages: number };
}

export interface CreateContactPayload {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  designation?: string;
  linkedin_url?: string;
  timezone?: string;
  notes?: string;
}

export interface ContactActivity {
  id: string;
  interaction_type: string;
  occurred_at: string;
  duration_minutes?: number;
  outcome?: string;
  detail?: string;
  actor_id: string;
}

export interface ContactTask {
  id: string;
  title: string;
  description?: string;
  due_date: string;
  priority: string;
  assignee_id: string;
  status: string;
  completed_at?: string;
  contact?: { id: string; first_name: string; last_name: string };
}

// ─── Contacts ─────────────────────────────────────────────────────────────────

export const contactsApi = {
  list: (params?: Record<string, string | number>) => {
    const qs = params ? '?' + new URLSearchParams(params as any).toString() : '';
    return apiFetch<PaginatedResult<ContactSummary>>(`${BASE}${qs}`);
  },
  get: (id: string) => apiFetch<ContactDetail>(`${BASE}/${id}`),
  create: (payload: CreateContactPayload) =>
    apiFetch<{ id: string; email: string; status: string }>(BASE, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  patch: (id: string, payload: Partial<CreateContactPayload>) =>
    apiFetch<ContactDetail>(`${BASE}/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  archive: (id: string) =>
    apiFetch<{ id: string; status: string }>(`${BASE}/${id}`, { method: 'DELETE' }),
  merge: (sourceId: string, targetContactId: string) =>
    apiFetch<ContactDetail>(`${BASE}/${sourceId}/merge`, {
      method: 'POST',
      body: JSON.stringify({ target_contact_id: targetContactId }),
    }),

  // Account links
  linkAccount: (contactId: string, accountId: string, roleTag: string) =>
    apiFetch(`${BASE}/${contactId}/accounts`, {
      method: 'POST',
      body: JSON.stringify({ account_id: accountId, role_tag: roleTag }),
    }),
  updateAccountLink: (contactId: string, accountId: string, roleTag: string) =>
    apiFetch(`${BASE}/${contactId}/accounts/${accountId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role_tag: roleTag }),
    }),
  unlinkAccount: (contactId: string, accountId: string) =>
    apiFetch(`${BASE}/${contactId}/accounts/${accountId}`, { method: 'DELETE' }),

  // Activities
  listActivities: (contactId: string, params?: Record<string, string | number>) => {
    const qs = params ? '?' + new URLSearchParams(params as any).toString() : '';
    return apiFetch<PaginatedResult<ContactActivity>>(`${BASE}/${contactId}/activities${qs}`);
  },
  logActivity: (contactId: string, payload: Omit<ContactActivity, 'id' | 'actor_id'>) =>
    apiFetch(`${BASE}/${contactId}/activities`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Tasks
  listTasks: (contactId: string, params?: Record<string, string | number>) => {
    const qs = params ? '?' + new URLSearchParams(params as any).toString() : '';
    return apiFetch<PaginatedResult<ContactTask>>(`${BASE}/${contactId}/tasks${qs}`);
  },
  createTask: (contactId: string, payload: Omit<ContactTask, 'id' | 'status' | 'completed_at' | 'contact'>) =>
    apiFetch(`${BASE}/${contactId}/tasks`, { method: 'POST', body: JSON.stringify(payload) }),
  updateTask: (contactId: string, taskId: string, payload: Partial<ContactTask>) =>
    apiFetch<ContactTask>(`${BASE}/${contactId}/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteTask: (contactId: string, taskId: string) =>
    apiFetch(`${BASE}/${contactId}/tasks/${taskId}`, { method: 'DELETE' }),

  // My tasks
  myTasks: (params?: Record<string, string | number>) => {
    const qs = params ? '?' + new URLSearchParams(params as any).toString() : '';
    return apiFetch<PaginatedResult<ContactTask & { contact: any }>>(`/api/v1/my/tasks${qs}`);
  },
};
