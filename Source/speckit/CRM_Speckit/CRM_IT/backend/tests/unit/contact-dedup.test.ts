describe('Contact duplicate detection — email normalisation', () => {
  const normalise = (email: string) => email.trim().toLowerCase();

  it('treats same-case emails as duplicate', () => {
    expect(normalise('priya@test.com')).toBe(normalise('priya@test.com'));
  });

  it('treats mixed-case emails as duplicate', () => {
    expect(normalise('Priya@Test.COM')).toBe(normalise('priya@test.com'));
  });

  it('treats emails with leading/trailing spaces as duplicate', () => {
    expect(normalise('  priya@test.com  ')).toBe(normalise('priya@test.com'));
  });

  it('does not treat different emails as duplicate', () => {
    expect(normalise('priya@test.com')).not.toBe(normalise('ravi@test.com'));
  });
});
