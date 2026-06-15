export const LeadStatus = {
  NEW: 'NEW',
  CONTACTED: 'CONTACTED',
  QUALIFIED: 'QUALIFIED',
  MQL: 'MQL',
  SQL: 'SQL',
  CONVERTED: 'CONVERTED',
  DISQUALIFIED: 'DISQUALIFIED',
  NURTURING: 'NURTURING',
} as const;
export type LeadStatus = (typeof LeadStatus)[keyof typeof LeadStatus];

export const LeadSource = {
  WEBSITE: 'WEBSITE',
  REFERRAL: 'REFERRAL',
  COLD_CALL: 'COLD_CALL',
  EMAIL_CAMPAIGN: 'EMAIL_CAMPAIGN',
  SOCIAL_MEDIA: 'SOCIAL_MEDIA',
  TRADE_SHOW: 'TRADE_SHOW',
  PARTNER: 'PARTNER',
  INBOUND: 'INBOUND',
  OTHER: 'OTHER',
} as const;
export type LeadSource = (typeof LeadSource)[keyof typeof LeadSource];
