import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SignInPanel, type SignInPanelProps } from './SignInPanel';

const handlers = () => ({
  onGoogle: vi.fn(),
  onEmailChange: vi.fn(),
  onSend: vi.fn(),
  onSendAgain: vi.fn(),
  onChangeEmail: vi.fn(),
});

const setup = (over: Partial<SignInPanelProps> = {}) => {
  const h = handlers();
  const props: SignInPanelProps = { phase: 'idle', email: '', ...h, ...over };
  const view = render(<SignInPanel {...props} />);
  return { ...h, view, props };
};

describe('SignInPanel', () => {
  it('idle: Google first, the unverified note, then the labelled email form', () => {
    const { onGoogle, onEmailChange, onSend } = setup();
    fireEvent.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(onGoogle).toHaveBeenCalledOnce();
    expect(screen.getByText(/Google may say the app is unverified/)).toBeInTheDocument();
    const field = screen.getByLabelText('Email address');
    expect(field).toHaveAttribute('type', 'email');
    expect(field).toHaveAttribute('autocomplete', 'email');
    expect(field).not.toHaveAttribute('aria-invalid');
    fireEvent.change(field, { target: { value: 'a@b.co' } });
    expect(onEmailChange).toHaveBeenCalledWith('a@b.co');
    fireEvent.submit(field.closest('form') as HTMLFormElement);
    expect(onSend).toHaveBeenCalledOnce();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('google: the Google button is busy', () => {
    setup({ phase: 'google' });
    expect(screen.getByRole('button', { name: 'Opening Google…' })).toBeDisabled();
  });

  it('browser: says to continue in the browser, keeps Google busy, and offers Cancel', () => {
    const onCancelGoogle = vi.fn();
    setup({ phase: 'browser', onCancelGoogle });
    expect(screen.getByRole('button', { name: 'Waiting for Google…' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Continue in your browser. Choose your Google account there, then come back to the app.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancelGoogle).toHaveBeenCalledOnce();
  });

  it('browser without a cancel handler shows no Cancel', () => {
    setup({ phase: 'browser' });
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });

  it('sending: the send button says Sending… and is disabled', () => {
    setup({ phase: 'sending', email: 'reader@example.com' });
    const b = screen.getByRole('button', { name: 'Sending…' });
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByLabelText('Email address')).toHaveValue('reader@example.com');
  });

  it('invalid: the field shows what is wrong and is tied to the message', () => {
    setup({ email: 'reader@example', invalid: true });
    const field = screen.getByLabelText('Email address');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    const error = screen.getByText(/Enter a full email address/);
    expect(field.getAttribute('aria-describedby')).toBe(error.id);
  });

  it('sent: a confirmation names the address and offers Send again and a different email', () => {
    const { onSendAgain, onChangeEmail } = setup({ phase: 'sent', sentTo: 'reader@example.com' });
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Check your email');
    expect(status).toHaveTextContent('reader@example.com');
    expect(status).toHaveTextContent('Open it on this device');
    expect(status).not.toHaveTextContent('A new link was sent');
    expect(screen.queryByLabelText('Email address')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Send again' }));
    expect(onSendAgain).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Use a different email' }));
    expect(onChangeEmail).toHaveBeenCalledOnce();
  });

  it('sent again: says a new link went out', () => {
    setup({ phase: 'sent', sentTo: 'reader@example.com', sentAgain: true });
    expect(screen.getByRole('status')).toHaveTextContent(
      'A new link was sent. Use the newest one.',
    );
  });

  it('sending again from the confirmation keeps the confirmation, busy', () => {
    setup({ phase: 'sending', sentTo: 'reader@example.com', email: 'reader@example.com' });
    expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Check your email');
  });

  it('failed: the reason shows under the form and the address is kept', () => {
    setup({
      phase: 'failed',
      email: 'reader@example.com',
      failure: { title: 'The link was not sent.', body: 'No connection.' },
    });
    expect(screen.getByRole('alert')).toHaveTextContent('The link was not sent. No connection.');
    expect(screen.getByLabelText('Email address')).toHaveValue('reader@example.com');
  });

  it('a message from a return shows above the actions', () => {
    setup({
      message: { title: 'That link is no longer valid.', body: 'Ask for a new one below.' },
    });
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('That link is no longer valid. Ask for a new one below.');
    const google = screen.getByRole('button', { name: 'Continue with Google' });
    expect(status.compareDocumentPosition(google) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('puts focus in the empty field when the reader goes back from the confirmation', () => {
    const { view, props } = setup({ phase: 'sent', sentTo: 'reader@example.com' });
    view.rerender(<SignInPanel {...props} phase="idle" sentTo={undefined} email="" />);
    expect(screen.getByLabelText('Email address')).toHaveFocus();
  });

  it('does not steal focus on first render', () => {
    setup();
    expect(screen.getByLabelText('Email address')).not.toHaveFocus();
  });

  describe('code from the email (spec 053)', () => {
    const sent = { phase: 'sent' as const, email: 'r@x.co', sentTo: 'r@x.co' };

    it('offers a labelled numeric code field and a primary sign-in button', () => {
      const onCodeChange = vi.fn();
      const onVerify = vi.fn();
      setup({ ...sent, code: '', onCodeChange, onVerify });
      expect(screen.getByRole('status')).toHaveTextContent(
        'We sent a sign-in link and a 6-digit code to r@x.co. Open the link on this device, or type the code here.',
      );
      const field = screen.getByLabelText('Code from the email');
      expect(field).toHaveAttribute('inputmode', 'numeric');
      expect(field).toHaveAttribute('autocomplete', 'one-time-code');
      expect(field).toHaveAttribute('placeholder', '123 456');
      expect(field).not.toHaveAttribute('aria-invalid');
      fireEvent.change(field, { target: { value: '123 456' } });
      expect(onCodeChange).toHaveBeenCalledWith('123 456');
      const button = screen.getByRole('button', { name: 'Sign in with code' });
      expect(button).toHaveClass('nr-button--primary');
      fireEvent.click(button);
      expect(onVerify).toHaveBeenCalledOnce();
      expect(screen.getByRole('button', { name: 'Send again' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Use a different email' })).toBeInTheDocument();
    });

    it('shows the format error tied to the field', () => {
      setup({ ...sent, code: '12', codeInvalid: true, onVerify: vi.fn() });
      const field = screen.getByLabelText('Code from the email');
      expect(field).toHaveAttribute('aria-invalid', 'true');
      expect(field).toHaveAccessibleDescription('Enter the 6-digit code from the email.');
    });

    it('shows why a code did not work as an alert', () => {
      setup({ ...sent, code: '123456', codeFailure: 'That code didn’t work.', onVerify: vi.fn() });
      expect(screen.getByRole('alert')).toHaveTextContent('That code didn’t work.');
      expect(screen.getByLabelText('Code from the email')).toHaveAttribute('aria-invalid', 'true');
    });

    it('is busy while the code is checked', () => {
      setup({ ...sent, code: '123456', verifying: true, onVerify: vi.fn() });
      expect(screen.getByRole('button', { name: 'Signing in…' })).toBeDisabled();
    });

    it('says to use the newest link or code after sending again', () => {
      setup({ ...sent, sentAgain: true, onVerify: vi.fn() });
      expect(screen.getByText('A new email was sent. Use the newest link or code.')).toBeVisible();
    });

    it('without a verify handler keeps the link-only wording and no field', () => {
      setup({ ...sent });
      expect(screen.getByRole('status')).toHaveTextContent('Open it on this device');
      expect(screen.queryByLabelText('Code from the email')).toBeNull();
    });

    it('treats a missing code as empty and ignores typing without a handler', () => {
      setup({ ...sent, onVerify: vi.fn() });
      const field = screen.getByLabelText('Code from the email');
      expect(field).toHaveValue('');
      fireEvent.change(field, { target: { value: '1' } });
    });
  });
});
