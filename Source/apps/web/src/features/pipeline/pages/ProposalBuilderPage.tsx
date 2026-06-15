/**
 * PIPE-15: Proposal Builder — line items from catalog, totals, submit-for-approval, send.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PageShell } from '../../../components/layout/PageShell';
import { useSetHeaderActions } from '../../../hooks/useHeaderActions';
import {
  useProposals,
  useCreateProposal,
  useCreateQuote,
  useSubmitForApproval,
  useSendProposal,
  useProducts,
} from '../hooks/usePipeline';
import { cn } from '../../../lib/cn';
import type { Product, Proposal, Quote } from '../api/pipelineApi';

interface LineItemRow {
  id: string;
  description: string;
  quantity: number;
  unit_price: number;
  discount: number;
  gst_rate: number;
  product_id: string | null;
}

function calcLine(row: LineItemRow): number {
  const net = row.quantity * row.unit_price * (1 - row.discount / 100);
  return net * (1 + row.gst_rate / 100);
}

function calcTotals(rows: LineItemRow[]): { subtotal: number; gst: number; total: number } {
  let subtotal = 0;
  let gst = 0;
  rows.forEach((r) => {
    const net = r.quantity * r.unit_price * (1 - r.discount / 100);
    subtotal += net;
    gst += net * r.gst_rate / 100;
  });
  return { subtotal, gst, total: subtotal + gst };
}

function formatCurrency(v: number): string {
  if (v >= 10000000) return `₹${(v / 10000000).toFixed(2)}Cr`;
  if (v >= 100000) return `₹${(v / 100000).toFixed(2)}L`;
  return `₹${v.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

const APPROVAL_THRESHOLD = 500000; // 5 Lakhs

export function ProposalBuilderPage(): React.ReactElement {
  const { id: oppId } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: proposalsData } = useProposals(oppId ?? '');
  const proposals = (proposalsData as unknown as Proposal[] | undefined) ?? [];

  const { data: productsData } = useProducts();
  const products = (productsData as unknown as Product[] | undefined) ?? [];

  const createProposal = useCreateProposal();
  const createQuote = useCreateQuote();
  const submitForApproval = useSubmitForApproval();
  const sendProposal = useSendProposal();

  const [proposalTitle, setProposalTitle] = useState('');
  const [activeProposalId, setActiveProposalId] = useState<string | null>(null);
  const [lineItems, setLineItems] = useState<LineItemRow[]>([
    { id: crypto.randomUUID(), description: '', quantity: 1, unit_price: 0, discount: 0, gst_rate: 18, product_id: null },
  ]);
  const [isSaving, setIsSaving] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  // Sync active proposal from list
  useEffect(() => {
    if (proposals.length > 0 && !activeProposalId) {
      setActiveProposalId(proposals[0].id);
    }
  }, [proposals, activeProposalId]);

  const activeProposal: Proposal | null =
    proposals.find((p) => p.id === activeProposalId) ?? null;

  const totals = calcTotals(lineItems);

  function addLine(): void {
    setLineItems((prev) => [
      ...prev,
      { id: crypto.randomUUID(), description: '', quantity: 1, unit_price: 0, discount: 0, gst_rate: 18, product_id: null },
    ]);
  }

  function removeLine(id: string): void {
    setLineItems((prev) => prev.filter((r) => r.id !== id));
  }

  function updateLine<K extends keyof LineItemRow>(id: string, key: K, value: LineItemRow[K]): void {
    setLineItems((prev) => prev.map((r) => (r.id === id ? { ...r, [key]: value } : r)));
  }

  function pickProduct(lineId: string, productId: string): void {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    setLineItems((prev) =>
      prev.map((r) =>
        r.id === lineId
          ? { ...r, product_id: productId, description: product.name, unit_price: product.unitPrice }
          : r,
      ),
    );
  }

  async function handleCreateProposalAndQuote(): Promise<void> {
    if (!oppId || !proposalTitle.trim()) return;
    setServerError(null);
    setIsSaving(true);
    try {
      // 1. Create proposal
      const prop = await createProposal.mutateAsync({ oppId, payload: { title: proposalTitle } });
      const newPropId = (prop as unknown as { id: string }).id;
      // 2. Create quote linked to proposal
      await createQuote.mutateAsync({
        opportunity_id: oppId,
        proposal_id: newPropId,
        line_items: lineItems.map((li) => ({
          description: li.description,
          quantity: li.quantity,
          unit_price: li.unit_price,
          discount: li.discount,
          gst_rate: li.gst_rate,
          product_id: li.product_id,
        })),
      });
      setActiveProposalId(newPropId);
      setProposalTitle('');
    } catch (err: unknown) {
      setServerError((err as { message?: string })?.message ?? 'Failed to save proposal');
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSubmitForApproval(proposalId: string): Promise<void> {
    setServerError(null);
    try {
      await submitForApproval.mutateAsync(proposalId);
    } catch (err: unknown) {
      setServerError((err as { message?: string })?.message ?? 'Failed to submit');
    }
  }

  async function handleSend(proposalId: string): Promise<void> {
    setServerError(null);
    try {
      await sendProposal.mutateAsync(proposalId);
    } catch (err: unknown) {
      setServerError((err as { message?: string })?.message ?? 'Failed to send');
    }
  }

  useSetHeaderActions(
    <div className="flex items-center gap-2">
      <button className="btn btn-sm btn-ghost" onClick={() => navigate(`/pipeline/deals/${oppId ?? ''}`)} type="button">
        Back to Deal
      </button>
    </div>,
    [oppId, navigate],
  );

  return (
    <PageShell title="Proposal Builder" subtitle="Build quotes and send proposals to customers">
      <div className="flex gap-5 flex-col xl:flex-row">
        {/* Main builder */}
        <div className="flex-1 flex flex-col gap-4">
          {serverError && (
            <div className="alert alert-error text-[13px]">{serverError}</div>
          )}

          {/* New proposal header */}
          <div className="bg-white rounded-xl shadow-sm p-5">
            <h3 className="text-[14px] font-semibold text-gray-800 mb-3">Proposal Title</h3>
            <input
              type="text"
              className="input input-bordered w-full text-[13px]"
              placeholder="e.g. Cloud Migration Proposal v1"
              value={proposalTitle}
              onChange={(e) => setProposalTitle(e.target.value)}
              data-testid="proposal-title-input"
            />
          </div>

          {/* Line Items */}
          <div className="bg-white rounded-xl shadow-sm p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[14px] font-semibold text-gray-800">Line Items</h3>
              <button className="btn btn-xs btn-outline" onClick={addLine} type="button">
                + Add Line
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[12px]" data-testid="line-items-table">
                <thead>
                  <tr className="text-gray-400 border-b border-gray-100">
                    <th className="pb-2 text-left font-medium w-8">#</th>
                    <th className="pb-2 text-left font-medium">Description</th>
                    <th className="pb-2 text-right font-medium w-20">Qty</th>
                    <th className="pb-2 text-right font-medium w-28">Unit Price</th>
                    <th className="pb-2 text-right font-medium w-16">Disc%</th>
                    <th className="pb-2 text-right font-medium w-16">GST%</th>
                    <th className="pb-2 text-right font-medium w-28">Total</th>
                    <th className="pb-2 w-8" />
                  </tr>
                </thead>
                <tbody>
                  {lineItems.map((row, idx) => (
                    <tr key={row.id} className="border-b border-gray-50" data-testid={`line-item-${row.id}`}>
                      <td className="py-2 text-gray-400">{idx + 1}</td>
                      <td className="py-2 pr-2">
                        <div className="flex gap-1">
                          <select
                            className="select select-bordered select-xs w-28 flex-shrink-0"
                            value={row.product_id ?? ''}
                            onChange={(e) => pickProduct(row.id, e.target.value)}
                          >
                            <option value="">Catalog...</option>
                            {products.map((p) => (
                              <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                          </select>
                          <input
                            type="text"
                            className="input input-bordered input-xs flex-1"
                            placeholder="Description"
                            value={row.description}
                            onChange={(e) => updateLine(row.id, 'description', e.target.value)}
                          />
                        </div>
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          className="input input-bordered input-xs w-full text-right"
                          value={row.quantity}
                          min={0.01}
                          step={0.01}
                          onChange={(e) => updateLine(row.id, 'quantity', Number(e.target.value))}
                          data-testid={`qty-${row.id}`}
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          className="input input-bordered input-xs w-full text-right"
                          value={row.unit_price}
                          min={0}
                          onChange={(e) => updateLine(row.id, 'unit_price', Number(e.target.value))}
                          data-testid={`price-${row.id}`}
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          className="input input-bordered input-xs w-full text-right"
                          value={row.discount}
                          min={0}
                          max={100}
                          onChange={(e) => updateLine(row.id, 'discount', Number(e.target.value))}
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          type="number"
                          className="input input-bordered input-xs w-full text-right"
                          value={row.gst_rate}
                          min={0}
                          max={28}
                          onChange={(e) => updateLine(row.id, 'gst_rate', Number(e.target.value))}
                        />
                      </td>
                      <td className="py-2 text-right font-bold text-gray-800">
                        {formatCurrency(calcLine(row))}
                      </td>
                      <td className="py-2 pl-1">
                        <button
                          type="button"
                          onClick={() => removeLine(row.id)}
                          className="text-red-400 hover:text-red-600"
                          disabled={lineItems.length === 1}
                        >
                          ×
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="border-t border-gray-100 mt-3 pt-3 flex flex-col items-end gap-1 text-[13px]" data-testid="quote-totals">
              <div className="flex gap-6">
                <span className="text-gray-400">Subtotal</span>
                <span className="font-medium text-gray-800 w-28 text-right">{formatCurrency(totals.subtotal)}</span>
              </div>
              <div className="flex gap-6">
                <span className="text-gray-400">GST</span>
                <span className="font-medium text-gray-800 w-28 text-right">{formatCurrency(totals.gst)}</span>
              </div>
              <div className="flex gap-6 text-[15px]">
                <span className="font-semibold text-gray-800">Total</span>
                <span className="font-bold text-[#507d2a] w-28 text-right">{formatCurrency(totals.total)}</span>
              </div>
              {totals.total > APPROVAL_THRESHOLD && (
                <p className="text-[11px] text-orange-600 mt-1">
                  Total exceeds ₹5L — approval required before sending.
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-2 mt-4 justify-end">
              <button
                className="btn btn-sm bg-[#507d2a] text-white hover:bg-[#3e6020] border-none"
                onClick={handleCreateProposalAndQuote}
                disabled={isSaving || !proposalTitle.trim()}
                data-testid="save-proposal-btn"
              >
                {isSaving ? 'Saving...' : 'Save Proposal'}
              </button>
            </div>
          </div>
        </div>

        {/* Sidebar — existing proposals */}
        <div className="w-full xl:w-72 flex flex-col gap-4">
          <div className="bg-white rounded-xl shadow-sm p-4">
            <h3 className="text-[13px] font-semibold text-gray-700 mb-3">Proposals</h3>
            {proposals.length === 0 ? (
              <p className="text-[12px] text-gray-400">No proposals yet.</p>
            ) : (
              <div className="flex flex-col gap-2">
                {proposals.map((p) => (
                  <div
                    key={p.id}
                    className={cn(
                      'p-3 rounded-xl border cursor-pointer transition-all',
                      activeProposalId === p.id
                        ? 'border-[#507d2a] bg-[#f0f5ea]'
                        : 'border-gray-100 hover:border-gray-200',
                    )}
                    onClick={() => setActiveProposalId(p.id)}
                    data-testid={`proposal-item-${p.id}`}
                  >
                    <p className="text-[12px] font-semibold text-gray-800 truncate">{p.title}</p>
                    <p className="text-[11px] text-gray-400 mt-0.5">v{p.version} · {p.status}</p>
                    {p.requiresApproval && p.status === 'DRAFT' && (
                      <span className="text-[10px] text-orange-600">Needs approval</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Active proposal actions */}
          {activeProposal && (
            <div className="bg-white rounded-xl shadow-sm p-4 flex flex-col gap-2">
              <h3 className="text-[13px] font-semibold text-gray-700 mb-1">Actions</h3>
              {activeProposal.status === 'DRAFT' && (
                <button
                  className="btn btn-sm btn-outline w-full"
                  onClick={() => handleSubmitForApproval(activeProposal.id)}
                  data-testid="submit-approval-btn"
                >
                  Submit for Approval
                </button>
              )}
              {(activeProposal.status === 'APPROVED' || activeProposal.status === 'DRAFT') && (
                <button
                  className="btn btn-sm bg-[#507d2a] text-white border-none w-full"
                  onClick={() => handleSend(activeProposal.id)}
                  data-testid="send-proposal-btn"
                >
                  Send to Customer
                </button>
              )}
              {activeProposal.sentAt && (
                <p className="text-[11px] text-gray-400 text-center">
                  Sent: {new Date(activeProposal.sentAt).toLocaleDateString('en-IN')}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}
