import { describe, it, expect } from 'vitest';
import { LeadSchema } from './lead';
import { LeadStatus, LeadSource } from '../enums/lead';

// PLAT-5: Zod schema round-trip parse test
describe('LeadSchema', () => {
  it('parses a valid lead', () => {
    const result = LeadSchema.parse({
      firstName: 'Rajan',
      lastName: 'Singh',
      email: 'rajan@example.com',
      status: LeadStatus.NEW,
    });
    expect(result.firstName).toBe('Rajan');
    expect(result.score).toBe(0); // default
    expect(result.status).toBe(LeadStatus.NEW);
  });

  it('rejects invalid email', () => {
    expect(() =>
      LeadSchema.parse({ firstName: 'A', lastName: 'B', email: 'not-an-email' })
    ).toThrow();
  });

  it('round-trips: parse then stringify', () => {
    const input = {
      firstName: 'Priya',
      lastName: 'Sharma',
      email: 'priya@it.com',
      source: LeadSource.WEBSITE,
    };
    const parsed = LeadSchema.parse(input);
    const json = JSON.stringify(parsed);
    const reparsed = LeadSchema.parse(JSON.parse(json));
    expect(reparsed.email).toBe(input.email);
  });
});
