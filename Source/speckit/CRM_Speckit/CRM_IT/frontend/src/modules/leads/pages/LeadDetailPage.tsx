import React from 'react';
import { useParams } from 'react-router-dom';
import { LeadDetail } from '../components/LeadDetail';

export function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const userRole = localStorage.getItem('crm_role') ?? 'SALES_EXECUTIVE';

  if (!id) return <div>Lead ID missing</div>;
  return <LeadDetail leadId={id} userRole={userRole} />;
}
