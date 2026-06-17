/**
 * Report Scheduling UI (ANLY-11)
 */
import React, { useState } from 'react';
import { PageShell } from '../../../components/layout/PageShell';
import { useSchedules, useCreateSchedule, useDeleteSchedule } from '../hooks/use-analytics';
import type { ScheduleFrequency } from '../api/analytics-api';

export function ReportSchedulePage(): React.ReactElement {
  const { data: schedules = [], isLoading } = useSchedules();
  const createSchedule = useCreateSchedule();
  const deleteSchedule = useDeleteSchedule();

  const [reportName, setReportName] = useState('');
  const [frequency, setFrequency] = useState<ScheduleFrequency>('weekly');
  const [recipients, setRecipients] = useState('');
  const [entity, setEntity] = useState('lead');

  const handleCreate = (e: React.FormEvent): void => {
    e.preventDefault();
    createSchedule.mutate({
      report_name: reportName,
      definition: { entity, fields: ['id', 'status'] },
      frequency,
      recipients: recipients.split(',').map((r) => r.trim()).filter(Boolean),
    });
    setReportName('');
    setRecipients('');
  };

  return (
    <PageShell title="Report Schedules" subtitle="Schedule recurring report delivery via email">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Create form */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl shadow-sm p-6">
            <h3 className="font-semibold text-gray-700 mb-4">New Schedule</h3>
            <form id="schedule-form" onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="label label-text text-xs">Report Name</label>
                <input
                  className="input input-bordered w-full"
                  placeholder="e.g. Weekly Pipeline"
                  value={reportName}
                  onChange={(e) => setReportName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="label label-text text-xs">Entity</label>
                <select
                  className="select select-bordered w-full"
                  value={entity}
                  onChange={(e) => setEntity(e.target.value)}
                >
                  {['lead', 'deal', 'invoice', 'ticket', 'account'].map((e) => (
                    <option key={e} value={e}>{e}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label label-text text-xs">Frequency</label>
                <select
                  className="select select-bordered w-full"
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as ScheduleFrequency)}
                >
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
              <div>
                <label className="label label-text text-xs">Recipients (comma-separated)</label>
                <input
                  className="input input-bordered w-full"
                  placeholder="a@co.com, b@co.com"
                  value={recipients}
                  onChange={(e) => setRecipients(e.target.value)}
                  required
                />
              </div>
              <button
                type="submit"
                className="btn btn-primary w-full"
                disabled={createSchedule.isPending}
              >
                {createSchedule.isPending ? 'Saving...' : 'Create Schedule'}
              </button>
            </form>
          </div>
        </div>

        {/* List */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl shadow-sm p-6">
            <h3 className="font-semibold text-gray-700 mb-4">Active Schedules</h3>
            {isLoading ? (
              <div className="text-center py-8 text-gray-400">Loading...</div>
            ) : schedules.length === 0 ? (
              <p className="text-gray-400 text-sm">No schedules yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="table w-full">
                  <thead>
                    <tr>
                      <th>Report</th>
                      <th>Frequency</th>
                      <th>Recipients</th>
                      <th>Next Run</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {schedules.map((s) => (
                      <tr key={s.id}>
                        <td className="font-medium">{s.report_name}</td>
                        <td className="capitalize">{s.frequency}</td>
                        <td className="text-xs">{s.recipients.join(', ')}</td>
                        <td className="text-xs">{s.next_run ? new Date(s.next_run).toLocaleDateString('en-IN') : '—'}</td>
                        <td>
                          <button
                            className="btn btn-xs btn-ghost text-red-500"
                            onClick={() => deleteSchedule.mutate(s.id)}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </PageShell>
  );
}
