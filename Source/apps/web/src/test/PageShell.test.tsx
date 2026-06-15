import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PageShell } from '../components/layout/PageShell';

// PLAT-7: Pages wrap in PageShell
describe('PageShell', () => {
  it('renders children inside main', () => {
    render(
      <MemoryRouter>
        <PageShell title="Test Page">
          <div data-testid="child-content">Hello</div>
        </PageShell>
      </MemoryRouter>
    );
    expect(screen.getByTestId('child-content')).toBeTruthy();
  });

  it('renders header with the title', () => {
    render(
      <MemoryRouter>
        <PageShell title="My CRM Page">
          <span>Content</span>
        </PageShell>
      </MemoryRouter>
    );
    expect(screen.getByText('My CRM Page')).toBeTruthy();
  });
});
