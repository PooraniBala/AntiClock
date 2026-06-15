import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AccountCard } from '../../features/account/components/AccountCard';
import type { Account } from '../../features/account/api/accountApi';

const baseAccount: Account = {
  id: 'acc-1',
  name: 'Infosys Ltd',
  industry: 'IT Services',
  website: 'https://infosys.com',
  phone: null,
  email: null,
  address: null,
  tier: 'STRATEGIC',
  annualRevenue: '24000000',
  employeeCount: 50000,
  healthScore: 85,
  notes: null,
  parentId: null,
  createdAt: '2025-01-01T00:00:00Z',
  updatedAt: '2025-01-01T00:00:00Z',
};

function renderCard(account = baseAccount, onDelete?: (id: string) => void) {
  return render(
    <MemoryRouter>
      <AccountCard account={account} onDelete={onDelete} />
    </MemoryRouter>
  );
}

describe('AccountCard', () => {
  it('renders account name', () => {
    renderCard();
    expect(screen.getByText('Infosys Ltd')).toBeTruthy();
  });

  it('renders tier badge', () => {
    renderCard();
    // Tier badge appears twice (subtitle and badge) — just check at least one
    expect(screen.getAllByText('Strategic').length).toBeGreaterThan(0);
  });

  it('renders health score', () => {
    renderCard();
    // Health shows as number in one of the grid cells
    expect(screen.getByText('85')).toBeTruthy();
  });

  it('renders industry and tier in subtitle', () => {
    renderCard();
    expect(screen.getByText('IT Services · Strategic')).toBeTruthy();
  });

  it('renders View Account link to account detail', () => {
    renderCard();
    const link = screen.getByRole('link', { name: /view account/i });
    expect(link.getAttribute('href')).toBe('/accounts/acc-1');
  });

  it('renders delete button when onDelete provided', () => {
    const onDelete = vi.fn();
    renderCard(baseAccount, onDelete);
    expect(screen.getByText('Delete')).toBeTruthy();
  });

  it('does not render delete button when onDelete not provided', () => {
    renderCard();
    expect(screen.queryByText('Delete')).toBeNull();
  });

  it('displays initials from account name', () => {
    renderCard();
    expect(screen.getByText('I')).toBeTruthy();
  });

  it('shows — for null annualRevenue', () => {
    const acc = { ...baseAccount, annualRevenue: null };
    renderCard(acc);
    expect(screen.getByText('—')).toBeTruthy();
  });
});
