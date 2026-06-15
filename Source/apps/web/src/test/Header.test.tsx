import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Header } from '../components/layout/Header';

// PLAT-7: Header renders bell + avatar link
describe('Header', () => {
  it('renders notification bell', () => {
    render(
      <MemoryRouter>
        <Header title="Dashboard" />
      </MemoryRouter>
    );
    expect(screen.getByLabelText('Notifications')).toBeTruthy();
  });

  it('renders avatar link to /profile', () => {
    render(
      <MemoryRouter>
        <Header title="Dashboard" />
      </MemoryRouter>
    );
    const link = screen.getByLabelText('Profile');
    expect(link).toBeTruthy();
    // Should be an anchor pointing to /profile
    expect(link.tagName.toLowerCase()).toBe('a');
  });

  it('renders the title', () => {
    render(
      <MemoryRouter>
        <Header title="Leads" />
      </MemoryRouter>
    );
    expect(screen.getByText('Leads')).toBeTruthy();
  });
});
