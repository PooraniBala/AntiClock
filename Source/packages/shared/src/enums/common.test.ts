import { describe, it, expect } from 'vitest';
import { Priority, UserRole } from './common';
import { LeadStatus, LeadSource } from './lead';

describe('Shared enums', () => {
  it('Priority has expected values', () => {
    expect(Priority.LOW).toBe('LOW');
    expect(Priority.HIGH).toBe('HIGH');
    expect(Priority.CRITICAL).toBe('CRITICAL');
  });

  it('UserRole has expected values', () => {
    expect(UserRole.ADMIN).toBe('ADMIN');
    expect(UserRole.SALES_REP).toBe('SALES_REP');
  });

  it('LeadStatus has expected values', () => {
    expect(LeadStatus.NEW).toBe('NEW');
    expect(LeadStatus.CONVERTED).toBe('CONVERTED');
  });

  it('LeadSource has expected values', () => {
    expect(LeadSource.WEBSITE).toBe('WEBSITE');
    expect(LeadSource.REFERRAL).toBe('REFERRAL');
  });
});
