import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { display, reader, renderAt, routeAll } from '../../../tests/app';
import { demoSettingsApi } from '../../data/demoCatalogue';
import type { SettingsApi } from '../../data/settingsApi';
import { Settings } from '../Settings';

const at = (over: Parameters<typeof renderAt>[0] extends infer S ? Partial<S> : never = {}) =>
  renderAt({ path: '/settings', routes: routeAll(<Settings />), ...over });

describe('Settings', () => {
  it('shows who is signed in, how and since when, and signs out', async () => {
    const r = reader({ signedInAs: 'reader@example.com' });
    at({ reader: r });
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
    expect(await screen.findByText('Signed in with Google, December 8, 2026')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(r.signOut).toHaveBeenCalled();
  });

  it('names an email link sign-in, and leaves the line out when details do not load', async () => {
    const email: SettingsApi = {
      ...demoSettingsApi(),
      account: async () => ({ email: 'a@b.c', method: 'email', since: '2026-12-01T12:00:00Z' }),
    };
    const first = at({ settings: email });
    expect(await screen.findByText(/Signed in with an email link/)).toBeInTheDocument();
    first.unmount();
    const failing: SettingsApi = {
      ...demoSettingsApi(),
      account: () => Promise.reject(new Error('down')),
    };
    at({ settings: failing });
    await new Promise((r) => setTimeout(r, 5));
    expect(screen.queryByText(/Signed in with/)).toBeNull();
    expect(screen.getByText('reader@example.com')).toBeInTheDocument();
  });

  it('turns Show hidden items on for this run only (spec 122)', () => {
    at();
    const toggle = screen.getByRole('switch', { name: 'Show hidden items' });
    expect(toggle).not.toBeChecked();
    expect(screen.getByText('Turns off when you reopen News reader')).toBeInTheDocument();
    fireEvent.click(toggle);
    expect(toggle).toBeChecked();
  });

  it('offers four display modes and applies the one chosen', () => {
    const d = display({ theme: 'light' });
    at({ display: d });
    const group = screen.getByRole('radiogroup', { name: 'Display' });
    expect(group.querySelectorAll('input[type="radio"]')).toHaveLength(4);
    expect(screen.getByRole('radio', { name: /^Light/ })).toBeChecked();
    // Spec 087: the e-ink mode is offered as E-reader, with what it does.
    expect(screen.queryByRole('radio', { name: /^E-ink/ })).toBeNull();
    const ereader = screen.getByRole('radio', { name: /^E-reader/ });
    expect(ereader.closest('label')).toHaveTextContent(
      'Black and white with page turns, for e-ink screens',
    );
    fireEvent.click(ereader);
    expect(d.choose).toHaveBeenCalledWith('eink');
  });

  it('names E-reader when it could not be saved (spec 087)', () => {
    at({ display: display({ theme: 'eink', saveFailed: true }) });
    expect(screen.getByText(/couldn’t be saved to your account/)).toHaveTextContent(
      'E-reader is on for this device',
    );
  });

  it('says when a mode is on here but could not be saved to the account', () => {
    at({ display: display({ theme: 'dark', saveFailed: true }) });
    expect(screen.getByText(/couldn’t be saved to your account/)).toHaveTextContent(
      'Dark is on for this device, but couldn’t be saved to your account',
    );
  });

  it('shows the reader message and keeps the Gmail block', async () => {
    at({ reader: reader({ message: 'Gmail connected: x@y.z' }) });
    expect(screen.getByText('Gmail connected: x@y.z')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Connect Gmail' })).toBeInTheDocument(),
    );
  });

  it('offers to run setup again from Getting started (spec 062)', () => {
    at();
    expect(screen.getByRole('heading', { name: 'Getting started' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Run setup again/ });
    expect(link).toHaveAttribute('href', '/setup');
    expect(link).toHaveTextContent('Keeps your current choices');
  });
});

describe('Settings font size (spec 097)', () => {
  it('has a slider that sets the text size for this device', async () => {
    localStorage.clear();
    at();
    const slider = await screen.findByRole('slider', { name: 'Text size' });
    expect(slider).toHaveAttribute('aria-valuetext', 'Default');
    fireEvent.change(slider, { target: { value: '0' } });
    expect(screen.getByRole('slider', { name: 'Text size' })).toHaveAttribute(
      'aria-valuetext',
      'Small',
    );
    expect(localStorage.getItem('nr.textSize')).toBe('small');
    expect(document.documentElement.style.getPropertyValue('--nr-text-scale')).toBe('0.9');
    localStorage.clear();
  });

  it('says it sizes the app’s text and where a newsletter is sized (spec 114)', async () => {
    at();
    expect(
      await screen.findByText(/Each newsletter has its own size in its ⋯ menu/),
    ).toBeInTheDocument();
  });
});
