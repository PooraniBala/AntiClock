import { useState, useCallback } from 'react';
import { contactsApi, ContactSummary, ContactDetail, CreateContactPayload, PaginatedResult } from '../services/contacts.api';

interface ContactsState {
  list: PaginatedResult<ContactSummary> | null;
  selected: ContactDetail | null;
  loading: boolean;
  error: string | null;
  duplicateError: { existing_id: string; merge_url: string } | null;
}

export function useContacts() {
  const [state, setState] = useState<ContactsState>({
    list: null,
    selected: null,
    loading: false,
    error: null,
    duplicateError: null,
  });

  const setLoading = (loading: boolean) => setState((s) => ({ ...s, loading }));
  const setError = (error: string | null) => setState((s) => ({ ...s, error }));

  const fetchContacts = useCallback(async (params?: Record<string, string | number>) => {
    setLoading(true);
    setError(null);
    try {
      const result = await contactsApi.list(params);
      setState((s) => ({ ...s, list: result, loading: false }));
    } catch (err: any) {
      setState((s) => ({ ...s, error: err.message, loading: false }));
    }
  }, []);

  const fetchContact = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const contact = await contactsApi.get(id);
      setState((s) => ({ ...s, selected: contact, loading: false }));
    } catch (err: any) {
      setState((s) => ({ ...s, error: err.message, loading: false }));
    }
  }, []);

  const createContact = useCallback(async (payload: CreateContactPayload) => {
    setLoading(true);
    setState((s) => ({ ...s, duplicateError: null, error: null }));
    try {
      const result = await contactsApi.create(payload);
      setLoading(false);
      return result;
    } catch (err: any) {
      if (err.status === 409 && err.body?.error === 'DUPLICATE_CONTACT') {
        setState((s) => ({
          ...s,
          loading: false,
          duplicateError: { existing_id: err.body.existing_id, merge_url: err.body.merge_url },
        }));
      } else {
        setState((s) => ({ ...s, error: err.message, loading: false }));
      }
      return null;
    }
  }, []);

  const patchContact = useCallback(async (id: string, payload: Partial<CreateContactPayload>) => {
    setLoading(true);
    setError(null);
    try {
      const updated = await contactsApi.patch(id, payload);
      setState((s) => ({ ...s, selected: updated, loading: false }));
      return updated;
    } catch (err: any) {
      setState((s) => ({ ...s, error: err.message, loading: false }));
      return null;
    }
  }, []);

  const archiveContact = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await contactsApi.archive(id);
      setLoading(false);
      return result;
    } catch (err: any) {
      setState((s) => ({ ...s, error: err.message, loading: false }));
      return null;
    }
  }, []);

  const mergeContact = useCallback(async (sourceId: string, targetId: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await contactsApi.merge(sourceId, targetId);
      setLoading(false);
      return result;
    } catch (err: any) {
      setState((s) => ({ ...s, error: err.message, loading: false }));
      return null;
    }
  }, []);

  const clearDuplicateError = useCallback(() => {
    setState((s) => ({ ...s, duplicateError: null }));
  }, []);

  return {
    ...state,
    fetchContacts,
    fetchContact,
    createContact,
    patchContact,
    archiveContact,
    mergeContact,
    clearDuplicateError,
  };
}
