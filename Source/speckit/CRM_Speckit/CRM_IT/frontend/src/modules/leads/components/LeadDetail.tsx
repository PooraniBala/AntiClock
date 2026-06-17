import React, { useEffect, useState } from 'react';
import { leadsApi, LeadDetail as ILeadDetail } from '../services/leads.api';
import { LeadConvertModal } from './LeadConvertModal';

interface LeadDetailProps {
  leadId: string;
  userRole: string;
}

export function LeadDetail({ leadId, userRole }: LeadDetailProps) {
  const [lead, setLead] = useState<ILeadDetail | null>(null);
  const [showConvert, setShowConvert] = useState(false);

  useEffect(() => {
    leadsApi.get(leadId).then(setLead);
  }, [leadId]);

  if (!lead) return <div>Loading...</div>;

  const canConvert = lead.qualification_stage === 'SQL' &&
    ['SALES_EXECUTIVE', 'CRM_ADMIN'].includes(userRole) &&
    !lead.converted;

  return (
    <div style={{ maxWidth: 640, padding: 24 }}>
      <h2>{lead.first_name} {lead.last_name}</h2>
      <p>{lead.company_name} · {lead.job_title}</p>
      <p>Stage: <strong>{lead.qualification_stage}</strong> · Score: <strong>{lead.lead_score}</strong></p>
      <p>Source: {lead.lead_source}</p>

      <section style={{ marginTop: 16, background: '#f9f9f9', padding: 12, borderRadius: 8 }}>
        <h4>BANT</h4>
        <p>Budget: {lead.bant?.budget ?? '—'}</p>
        <p>Authority: {lead.bant?.authority ?? '—'}</p>
        <p>Need: {lead.bant?.need ?? '—'}</p>
        <p>Timeline: {lead.bant?.timeline ?? '—'}</p>
      </section>

      {lead.converted && (
        <div style={{ marginTop: 16, padding: 10, background: '#d1fae5', borderRadius: 6 }}>
          ✅ Converted — Account: {lead.converted_account_id} · Contact: {lead.converted_contact_id}
        </div>
      )}

      {canConvert && (
        <button onClick={() => setShowConvert(true)} style={{ marginTop: 16, padding: '8px 16px', background: '#16a34a', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
          Convert Lead
        </button>
      )}

      {showConvert && (
        <LeadConvertModal lead={lead} onClose={() => setShowConvert(false)} onSuccess={() => { setShowConvert(false); leadsApi.get(leadId).then(setLead); }} />
      )}
    </div>
  );
}
