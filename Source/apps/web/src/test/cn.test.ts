import { describe, it, expect } from 'vitest';
import { cn } from '../lib/cn';

describe('cn utility', () => {
  it('merges class names', () => {
    expect(cn('btn', 'btn-primary')).toBe('btn btn-primary');
  });

  it('handles conditional classes', () => {
    const isActive = true;
    expect(cn('base', isActive && 'active')).toBe('base active');
  });

  it('resolves tailwind conflicts', () => {
    // tailwind-merge should resolve p-4 vs p-2 conflicts
    expect(cn('p-4', 'p-2')).toBe('p-2');
  });
});
