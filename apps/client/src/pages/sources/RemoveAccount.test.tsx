import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { demoAccounts } from '../../data/demoCatalogue';
import { RemoveAccount } from './RemoveAccount';

describe('RemoveAccount', () => {
  it('names one item and shows progress while removing', () => {
    const [account] = demoAccounts(new Date('2026-12-10T19:00:00Z'));
    render(
      <RemoveAccount
        account={{ ...account!, itemCount: 1 }}
        busy
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByRole('alertdialog')).toHaveTextContent('The 1 item Chicago Tribune has');
    expect(screen.getByRole('button', { name: 'Removing…' })).toBeDisabled();
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Tab' });
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});
