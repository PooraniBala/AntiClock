/**
 * INV-11: Invoice Aging report page — outstanding by age bucket.
 */
import React from 'react';
import { useAgingReport, useRevenueReport } from '../hooks/use-invoices';

function fmtINR(n: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
}

const BUCKET_COLORS: Record<string, string> = {
  '0-30': 'bg-green-100 text-green-800',
  '31-60': 'bg-yellow-100 text-yellow-800',
  '61-90': 'bg-orange-100 text-orange-800',
  '91+': 'bg-red-100 text-red-800',
};

export function InvoiceAgingPage(): React.ReactElement {
  const { data: buckets = [], isLoading: agingLoading } = useAgingReport();
  const { data: revenue = [], isLoading: revenueLoading } = useRevenueReport({ grouping: 'month' });

  const totalOutstanding = buckets.reduce((acc, b) => acc + Number(b.total), 0);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Invoice Reports</h1>
        <p className="text-sm text-gray-500 mt-0.5">Aging analysis &amp; revenue recognition</p>
      </div>

      {/* Aging report */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 space-y-4">
        <h2 className="text-base font-semibold text-gray-800 flex items-center gap-2">
          <span className="p-1 rounded bg-[#507d2a]">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </span>
          Invoice Aging (Outstanding)
        </h2>

        {agingLoading ? (
          <div className="flex justify-center py-6"><span className="loading loading-spinner loading-md text-primary" /></div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4" data-testid="aging-grid">
              {buckets.map((b) => (
                <div
                  key={b.bucket}
                  className={`rounded-lg p-4 text-center ${BUCKET_COLORS[b.bucket] ?? 'bg-gray-100 text-gray-700'}`}
                  data-testid={`bucket-${b.bucket}`}
                >
                  <p className="text-xs font-semibold uppercase tracking-wide mb-1">{b.bucket} days</p>
                  <p className="text-2xl font-bold">{b.count}</p>
                  <p className="text-xs mt-1 font-medium">{fmtINR(Number(b.total))}</p>
                </div>
              ))}
            </div>
            <p className="text-sm text-gray-500">
              Total outstanding: <span className="font-semibold text-gray-800">{fmtINR(totalOutstanding)}</span>
            </p>
          </>
        )}
      </div>

      {/* Revenue by month */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 space-y-4">
        <h2 className="text-base font-semibold text-gray-800 flex items-center gap-2">
          <span className="p-1 rounded bg-[#507d2a]">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="white" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          </span>
          Revenue by Month (Paid Invoices)
        </h2>
        {revenueLoading ? (
          <div className="flex justify-center py-6"><span className="loading loading-spinner loading-md text-primary" /></div>
        ) : revenue.length === 0 ? (
          <p className="text-gray-400 text-sm">No revenue data available.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table table-sm w-full">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase">
                <tr>
                  <th className="py-2 px-3">Period</th>
                  <th className="py-2 px-3">Invoices</th>
                  <th className="py-2 px-3 text-right">Revenue (₹)</th>
                </tr>
              </thead>
              <tbody>
                {revenue.map((r) => (
                  <tr key={r.period} className="hover:bg-gray-50">
                    <td className="py-2 px-3 font-medium">{r.period}</td>
                    <td className="py-2 px-3 text-gray-600">{r.invoiceCount}</td>
                    <td className="py-2 px-3 text-right font-semibold text-[#507d2a]">{fmtINR(Number(r.revenue))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
