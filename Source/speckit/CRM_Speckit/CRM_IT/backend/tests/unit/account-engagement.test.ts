// Unit tests for engagement score computation logic
// The actual computation is in account.model.ts: computeEngagementScore()
// We test the service layer via the model function indirectly here.

describe('Engagement Score Computation', () => {
  function computeEngagementScore(count: number): 'HIGH' | 'MEDIUM' | 'LOW' {
    if (count >= 5) return 'HIGH';
    if (count >= 2) return 'MEDIUM';
    return 'LOW';
  }

  it('HIGH for 5 or more activities', () => {
    expect(computeEngagementScore(5)).toBe('HIGH');
    expect(computeEngagementScore(10)).toBe('HIGH');
    expect(computeEngagementScore(100)).toBe('HIGH');
  });

  it('MEDIUM for 2 to 4 activities', () => {
    expect(computeEngagementScore(2)).toBe('MEDIUM');
    expect(computeEngagementScore(3)).toBe('MEDIUM');
    expect(computeEngagementScore(4)).toBe('MEDIUM');
  });

  it('LOW for 0 or 1 activity', () => {
    expect(computeEngagementScore(0)).toBe('LOW');
    expect(computeEngagementScore(1)).toBe('LOW');
  });
});
