/**
 * Custom Report Builder Page (ANLY-10)
 * Allows users to configure entity, fields, filters, grouping, then run and export.
 */
import React, { useState } from 'react';
import { PageShell } from '../../../components/layout/PageShell';
import { useRunReport, useExportReport } from '../hooks/use-analytics';
import type { ReportDefinition, ReportFilter, ReportMetric, AggFunc, ReportFormat } from '../api/analytics-api';

const ENTITIES = ['lead', 'deal', 'invoice', 'ticket', 'account', 'contact', 'activity', 'contract'];

const ENTITY_FIELDS: Record<string, string[]> = {
  lead: ['id', 'status', 'score', 'source', 'createdAt', 'ownerId', 'teamId'],
  deal: ['id', 'status', 'value', 'probability', 'closeDate', 'stageId', 'accountId', 'title'],
  invoice: ['id', 'status', 'total', 'subtotal', 'gstAmount', 'dueDate', 'issueDate', 'accountId'],
  ticket: ['id', 'status', 'priority', 'createdAt', 'resolvedAt', 'assignedToId', 'categoryId'],
  account: ['id', 'name', 'tier', 'healthScore', 'industry', 'createdAt'],
  contact: ['id', 'firstName', 'lastName', 'email', 'accountId', 'createdAt'],
  activity: ['id', 'type', 'status', 'createdAt', 'assignedToId'],
  contract: ['id', 'status', 'value', 'startDate', 'endDate', 'accountId'],
};

const AGG_FUNCS: AggFunc[] = ['count', 'sum', 'avg', 'min', 'max'];
const OPERATORS = ['eq', 'ne', 'gt', 'lt', 'gte', 'lte', 'in', 'contains'];

export function CustomReportBuilderPage(): React.ReactElement {
  const [entity, setEntity] = useState<string>('lead');
  const [selectedFields, setSelectedFields] = useState<string[]>(['id', 'status']);
  const [filters, setFilters] = useState<ReportFilter[]>([]);
  const [groupBy, setGroupBy] = useState<string[]>([]);
  const [metrics, setMetrics] = useState<ReportMetric[]>([]);

  const runReport = useRunReport();
  const exportReport = useExportReport();

  const availableFields = ENTITY_FIELDS[entity] ?? [];

  const toggleField = (f: string): void => {
    setSelectedFields((prev) =>
      prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f],
    );
  };

  const addFilter = (): void => {
    setFilters((prev) => [...prev, { field: availableFields[0] ?? 'id', operator: 'eq', value: '' }]);
  };

  const updateFilter = (idx: number, patch: Partial<ReportFilter>): void => {
    setFilters((prev) => prev.map((f, i) => (i === idx ? { ...f, ...patch } : f)));
  };

  const removeFilter = (idx: number): void => {
    setFilters((prev) => prev.filter((_, i) => i !== idx));
  };

  const toggleGroupBy = (f: string): void => {
    setGroupBy((prev) =>
      prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f],
    );
  };

  const addMetric = (): void => {
    setMetrics((prev) => [...prev, { field: availableFields[0] ?? 'id', func: 'count' }]);
  };

  const updateMetric = (idx: number, patch: Partial<ReportMetric>): void => {
    setMetrics((prev) => prev.map((m, i) => (i === idx ? { ...m, ...patch } : m)));
  };

  const removeMetric = (idx: number): void => {
    setMetrics((prev) => prev.filter((_, i) => i !== idx));
  };

  const buildDefinition = (): ReportDefinition => ({
    entity,
    fields: selectedFields.length > 0 ? selectedFields : ['id'],
    filters,
    group_by: groupBy,
    metrics,
  });

  const handleRun = (): void => {
    runReport.mutate(buildDefinition());
  };

  const handleExport = (fmt: ReportFormat): void => {
    exportReport.mutate(
      { definition: buildDefinition(), fmt },
      {
        onSuccess: (blob) => {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `report.${fmt}`;
          a.click();
          URL.revokeObjectURL(url);
        },
      },
    );
  };

  const result = runReport.data;

  return (
    <PageShell title="Custom Report Builder" subtitle="Define entity, fields, filters, grouping and run">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: builder config */}
        <div className="lg:col-span-1 space-y-4">
          {/* Entity */}
          <div className="bg-white rounded-xl shadow-sm p-4">
            <h3 className="font-semibold text-gray-700 mb-3 text-sm">1. Entity</h3>
            <select
              className="select select-bordered w-full"
              value={entity}
              onChange={(e) => {
                setEntity(e.target.value);
                setSelectedFields([]);
                setFilters([]);
                setGroupBy([]);
                setMetrics([]);
              }}
            >
              {ENTITIES.map((e) => (
                <option key={e} value={e}>
                  {e.charAt(0).toUpperCase() + e.slice(1)}
                </option>
              ))}
            </select>
          </div>

          {/* Fields */}
          <div className="bg-white rounded-xl shadow-sm p-4">
            <h3 className="font-semibold text-gray-700 mb-3 text-sm">2. Fields</h3>
            <div className="flex flex-wrap gap-2">
              {availableFields.map((f) => (
                <button
                  key={f}
                  onClick={() => toggleField(f)}
                  className={`btn btn-xs ${selectedFields.includes(f) ? 'btn-primary' : 'btn-outline'}`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Filters */}
          <div className="bg-white rounded-xl shadow-sm p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-gray-700 text-sm">3. Filters</h3>
              <button className="btn btn-xs btn-ghost" onClick={addFilter}>+ Add</button>
            </div>
            <div className="space-y-2">
              {filters.map((f, idx) => (
                <div key={idx} className="flex gap-1 items-center">
                  <select
                    className="select select-bordered select-xs flex-1"
                    value={f.field}
                    onChange={(e) => updateFilter(idx, { field: e.target.value })}
                  >
                    {availableFields.map((af) => (
                      <option key={af} value={af}>{af}</option>
                    ))}
                  </select>
                  <select
                    className="select select-bordered select-xs w-20"
                    value={f.operator}
                    onChange={(e) => updateFilter(idx, { operator: e.target.value })}
                  >
                    {OPERATORS.map((op) => (
                      <option key={op} value={op}>{op}</option>
                    ))}
                  </select>
                  <input
                    className="input input-bordered input-xs w-20"
                    value={String(f.value)}
                    onChange={(e) => updateFilter(idx, { value: e.target.value })}
                  />
                  <button className="btn btn-xs btn-ghost text-red-500" onClick={() => removeFilter(idx)}>✕</button>
                </div>
              ))}
            </div>
          </div>

          {/* Group by */}
          <div className="bg-white rounded-xl shadow-sm p-4">
            <h3 className="font-semibold text-gray-700 mb-3 text-sm">4. Group By</h3>
            <div className="flex flex-wrap gap-2">
              {availableFields.map((f) => (
                <button
                  key={f}
                  onClick={() => toggleGroupBy(f)}
                  className={`btn btn-xs ${groupBy.includes(f) ? 'btn-secondary' : 'btn-outline'}`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Metrics */}
          <div className="bg-white rounded-xl shadow-sm p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-semibold text-gray-700 text-sm">5. Metrics</h3>
              <button className="btn btn-xs btn-ghost" onClick={addMetric}>+ Add</button>
            </div>
            <div className="space-y-2">
              {metrics.map((m, idx) => (
                <div key={idx} className="flex gap-1 items-center">
                  <select
                    className="select select-bordered select-xs flex-1"
                    value={m.field}
                    onChange={(e) => updateMetric(idx, { field: e.target.value })}
                  >
                    {availableFields.map((af) => (
                      <option key={af} value={af}>{af}</option>
                    ))}
                  </select>
                  <select
                    className="select select-bordered select-xs w-20"
                    value={m.func}
                    onChange={(e) => updateMetric(idx, { func: e.target.value as AggFunc })}
                  >
                    {AGG_FUNCS.map((fn) => (
                      <option key={fn} value={fn}>{fn}</option>
                    ))}
                  </select>
                  <button className="btn btn-xs btn-ghost text-red-500" onClick={() => removeMetric(idx)}>✕</button>
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2">
            <button
              className="btn btn-primary w-full"
              onClick={handleRun}
              disabled={runReport.isPending}
            >
              {runReport.isPending ? 'Running...' : 'Run Report'}
            </button>
            <div className="flex gap-2">
              {(['csv', 'excel', 'pdf'] as ReportFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  className="btn btn-outline btn-sm flex-1"
                  onClick={() => handleExport(fmt)}
                  disabled={exportReport.isPending}
                >
                  {fmt.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: result table */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl shadow-sm p-6 min-h-[400px]">
            <h3 className="font-semibold text-gray-800 mb-4">Results</h3>
            {runReport.isError && (
              <div className="alert alert-error text-sm">
                {(runReport.error as Error)?.message ?? 'Failed to run report'}
              </div>
            )}
            {!result && !runReport.isPending && (
              <p className="text-gray-400 text-sm">Configure your report and click "Run Report".</p>
            )}
            {runReport.isPending && (
              <div className="text-center py-12 text-gray-400">Running...</div>
            )}
            {result && (
              <>
                <p className="text-xs text-gray-500 mb-3">{result.total} row(s)</p>
                <div className="overflow-x-auto">
                  <table className="table table-xs w-full">
                    <thead>
                      <tr>
                        {result.columns.map((col) => (
                          <th key={col}>{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {result.rows.slice(0, 100).map((row, idx) => (
                        <tr key={idx}>
                          {result.columns.map((col) => (
                            <td key={col}>{String(row[col] ?? '')}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </PageShell>
  );
}
