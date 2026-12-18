import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_CHOICES } from '../../alerts/alertsApi';
import { AlertsControls, clockText, TIMES } from './AlertsControls';

const ON = { ...DEFAULT_CHOICES, alertsOn: true };

describe('AlertsControls (mockups 1 to 7)', () => {
  it('shows how often only while alerts are on', () => {
    const onChange = vi.fn();
    const { rerender } = render(<AlertsControls choices={DEFAULT_CHOICES} onChange={onChange} />);
    expect(screen.queryByRole('radiogroup', { name: 'How often' })).toBeNull();
    fireEvent.click(screen.getByRole('switch', { name: 'Alerts' }));
    expect(onChange).toHaveBeenLastCalledWith(ON);
    rerender(<AlertsControls choices={ON} onChange={onChange} />);
    expect(screen.getByRole('radio', { name: /As they arrive/ })).toBeChecked();
    expect(screen.getByText('At 8:00 AM unless you change it')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /A few times a day/ }));
    expect(onChange).toHaveBeenLastCalledWith({ ...ON, frequency: 'few' });
    fireEvent.click(screen.getByRole('radio', { name: /Once a day/ }));
    expect(onChange).toHaveBeenLastCalledWith({ ...ON, frequency: 'daily' });
    fireEvent.click(screen.getByRole('switch', { name: 'Unread count on the app icon' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...ON, badgeOn: true });
  });

  it('lets the reader choose the daily time', () => {
    const onChange = vi.fn();
    const daily = { ...ON, frequency: 'daily' as const };
    render(<AlertsControls choices={daily} onChange={onChange} />);
    expect(screen.getByText('At the time you choose')).toBeInTheDocument();
    const select = screen.getByRole('combobox', { name: 'Time for the daily alert' });
    expect(select).toHaveValue('08:00');
    fireEvent.change(select, { target: { value: '18:30' } });
    expect(onChange).toHaveBeenLastCalledWith({ ...daily, dailyTime: '18:30' });
    fireEvent.click(screen.getByRole('radio', { name: /As they arrive/ }));
    expect(onChange).toHaveBeenLastCalledWith({ ...daily, frequency: 'arrival' });
  });

  it('reads Off where the device cannot do it', () => {
    render(
      <AlertsControls
        choices={ON}
        onChange={vi.fn()}
        alertsOff="Blocked by this device"
        badgeOff="Not available on this device"
      />,
    );
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.getAllByText('Off')).toHaveLength(2);
    expect(screen.getByText('Blocked by this device')).toBeInTheDocument();
  });

  it('writes times as a clock reads them', () => {
    expect(TIMES).toHaveLength(48);
    expect(clockText('00:00')).toBe('12:00 AM');
    expect(clockText('08:00')).toBe('8:00 AM');
    expect(clockText('12:30')).toBe('12:30 PM');
    expect(clockText('18:30')).toBe('6:30 PM');
    expect(clockText('')).toBe('12:00 AM');
  });
});
