import { beforeEach, describe, expect, it } from 'vitest';
import {
  invitedAddress,
  inviteOnlyNotice,
  isInviteNotice,
  notOwnGmail,
  notOwnGmailInSetup,
  refusedAddress,
  rememberGmailFor,
  rememberInvite,
  takeGmailFor,
} from './inviteOnly';

beforeEach(() => window.sessionStorage.clear());

describe('refusedAddress (spec 096)', () => {
  it('reads the address from a plain or URL-encoded refusal', () => {
    expect(refusedAddress('invite_only:Ana@Example.com')).toBe('ana@example.com');
    expect(refusedAddress('invite_only%3Aana%2Bnews%40example.com')).toBe('ana+news@example.com');
    expect(refusedAddress('Error: invite_only:a@b.co (403)')).toBe('a@b.co');
  });

  it('is empty when the refusal names no address, and null when it is not a refusal', () => {
    expect(refusedAddress('invite_only:')).toBe('');
    expect(refusedAddress('Signups not allowed')).toBeNull();
    expect(refusedAddress(null)).toBeNull();
    expect(refusedAddress(undefined)).toBeNull();
  });
});

describe('addresses kept for this tab', () => {
  it('keeps the invited address, cleaned', () => {
    expect(invitedAddress()).toBeNull();
    rememberInvite('  Maya@Example.com ');
    expect(invitedAddress()).toBe('maya@example.com');
  });

  it('keeps the reader’s own address while connecting Gmail, read once', () => {
    expect(takeGmailFor()).toBeNull();
    rememberGmailFor('Maya@Example.com');
    expect(takeGmailFor()).toBe('maya@example.com');
    expect(takeGmailFor()).toBeNull();
  });
});

describe('notices', () => {
  it('explains a refused email or Google account with no invitation', () => {
    expect(inviteOnlyNotice('ana@example.com', null, false)).toBe(
      'News reader is invite-only for now. There’s no invitation for ana@example.com, so no account was made and no email was sent. If someone told you about the app, ask them to invite you.',
    );
    expect(inviteOnlyNotice('ana.b@gmail.com', null, true)).toBe(
      'News reader is invite-only for now. There’s no invitation for the Google account ana.b@gmail.com, so no account was made. If someone told you about the app, ask them to invite you.',
    );
    expect(inviteOnlyNotice('', null, true)).toContain('no invitation for that account');
  });

  it('points an invited reader back to the invited address', () => {
    expect(inviteOnlyNotice('other@gmail.com', 'maya@example.com', true)).toBe(
      'Your invitation is for maya@example.com. You picked the Google account other@gmail.com, so no account was made. Continue with Google again and choose maya@example.com, or use the sign-in email.',
    );
    expect(inviteOnlyNotice('ana@example.com', 'maya@example.com', false)).toBe(
      'Your invitation is for maya@example.com. There’s no invitation for ana@example.com, so no account was made and no email was sent. Use maya@example.com instead.',
    );
    const gone =
      'News reader is invite-only for now. The invitation for maya@example.com was cancelled or has expired. Ask the person who invited you to send a new one.';
    expect(inviteOnlyNotice('maya@example.com', 'maya@example.com', false)).toBe(gone);
    expect(inviteOnlyNotice('', 'maya@example.com', true)).toBe(gone);
  });

  it('words the Gmail own-address refusal for Settings and for setup', () => {
    expect(notOwnGmail('maya@example.com', 'other@gmail.com')).toBe(
      'Gmail has to be maya@example.com. You picked other@gmail.com. The app connects only the Gmail account with your own address. Nothing from other@gmail.com was kept.',
    );
    expect(notOwnGmailInSetup('maya@example.com', 'other@gmail.com')).toBe(
      'You picked other@gmail.com. Connect the Gmail account for maya@example.com, or skip this step for now.',
    );
  });

  it('recognises its own sign-in notices', () => {
    expect(isInviteNotice(inviteOnlyNotice('a@b.co', null, false))).toBe(true);
    expect(isInviteNotice(inviteOnlyNotice('a@b.co', 'c@d.co', true))).toBe(true);
    expect(isInviteNotice('Check the address and try again.')).toBe(false);
  });
});
