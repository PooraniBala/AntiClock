/**
 * Contract API client (CONTR-7)
 * All calls go through apiClient which unwraps the {data, error, meta} envelope.
 */
import apiClient from '../../../lib/apiClient';

// ── Types ─────────────────────────────────────────────────────────────────────

export type ContractStatus =
  | 'DRAFT'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'TERMINATED'
  | 'PENDING_RENEWAL'
  | 'RENEWED';

export type SignatureStatus = 'PENDING' | 'SIGNED' | 'DECLINED' | 'EXPIRED';

export interface Contract {
  id: string;
  contractNumber: string;
  title: string;
  status: ContractStatus;
  startDate?: string | null;
  endDate?: string | null;
  value?: string | null;
  currency: string;
  terms?: string | null;
  autoRenew: boolean;
  renewalNoticeDays: number;
  accountId?: string | null;
  dealId?: string | null;
  createdAt: string;
  updatedAt: string;
  amendments?: Amendment[];
  signatures?: Signature[];
}

export interface Amendment {
  id: string;
  contractId: string;
  title: string;
  description?: string | null;
  changeDetails?: Record<string, unknown> | null;
  effectiveDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Signature {
  id: string;
  contractId: string;
  signerName: string;
  signerEmail: string;
  status: SignatureStatus;
  signedAt?: string | null;
  provider?: string | null;
  externalId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RenewalPipeline {
  within_30: Contract[];
  within_60: Contract[];
  within_90: Contract[];
}

export interface ContractCreatePayload {
  title: string;
  status?: ContractStatus;
  startDate?: string;
  endDate?: string;
  value?: number;
  currency?: string;
  terms?: string;
  autoRenew?: boolean;
  renewalNoticeDays?: number;
  accountId?: string;
  dealId?: string;
}

export interface ContractUpdatePayload {
  title?: string;
  status?: ContractStatus;
  startDate?: string;
  endDate?: string;
  value?: number;
  currency?: string;
  terms?: string;
  autoRenew?: boolean;
  renewalNoticeDays?: number;
  accountId?: string;
  dealId?: string;
}

export interface AmendmentCreatePayload {
  title: string;
  description?: string;
  changeDetails?: Record<string, unknown>;
  effectiveDate?: string;
}

export interface SignatureCreatePayload {
  signerName: string;
  signerEmail: string;
  provider?: string;
}

export interface SignatureCallbackPayload {
  status: SignatureStatus;
  signedAt?: string;
  externalId?: string;
}

// ── Contract API ──────────────────────────────────────────────────────────────

export async function fetchContracts(params?: {
  status?: ContractStatus;
  account_id?: string;
  auto_renew?: boolean;
  skip?: number;
  take?: number;
}): Promise<Contract[]> {
  const resp = await apiClient.get<Contract[]>('/v1/contracts', { params });
  return resp.data;
}

export async function fetchContract(id: string): Promise<Contract> {
  const resp = await apiClient.get<Contract>(`/v1/contracts/${id}`);
  return resp.data;
}

export async function createContract(payload: ContractCreatePayload): Promise<Contract> {
  const resp = await apiClient.post<Contract>('/v1/contracts', payload);
  return resp.data;
}

export async function updateContract(id: string, payload: ContractUpdatePayload): Promise<Contract> {
  const resp = await apiClient.patch<Contract>(`/v1/contracts/${id}`, payload);
  return resp.data;
}

export async function deleteContract(id: string): Promise<void> {
  await apiClient.delete(`/v1/contracts/${id}`);
}

export async function fetchRenewalPipeline(): Promise<RenewalPipeline> {
  const resp = await apiClient.get<RenewalPipeline>('/v1/contracts/renewals');
  return resp.data;
}

// ── Amendments API ────────────────────────────────────────────────────────────

export async function fetchAmendments(contractId: string): Promise<Amendment[]> {
  const resp = await apiClient.get<Amendment[]>(`/v1/contracts/${contractId}/amendments`);
  return resp.data;
}

export async function createAmendment(
  contractId: string,
  payload: AmendmentCreatePayload,
): Promise<Amendment> {
  const resp = await apiClient.post<Amendment>(`/v1/contracts/${contractId}/amendments`, payload);
  return resp.data;
}

// ── Signatures API ────────────────────────────────────────────────────────────

export async function createSignatureRequest(
  contractId: string,
  payload: SignatureCreatePayload,
): Promise<Signature> {
  const resp = await apiClient.post<Signature>(`/v1/contracts/${contractId}/signatures`, payload);
  return resp.data;
}

export async function applySignatureCallback(
  contractId: string,
  signatureId: string,
  payload: SignatureCallbackPayload,
): Promise<Signature> {
  const resp = await apiClient.patch<Signature>(
    `/v1/contracts/${contractId}/signatures/${signatureId}/callback`,
    payload,
  );
  return resp.data;
}
