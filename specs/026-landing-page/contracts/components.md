# Contract: design-system components

## `GoogleButton` (`@news-reader/ui`)

```ts
interface GoogleButtonProps {
  busy?: boolean;              // shows "Opening Google…", aria-busy, disabled
  onClick: () => void;
  label?: string;              // default "Continue with Google"
}
```

Google's light theme by default; dark theme under `[data-mode="dark"]` or the device dark setting without a mode; light theme under `[data-mode="eink"]`. Height 48px (44px touch target), full width of its container.

## `SignInPanel` (`@news-reader/ui`)

```ts
type SignInPhase = 'idle' | 'google' | 'sending' | 'sent' | 'failed';
interface SignInPanelProps {
  phase: SignInPhase;
  email: string;
  invalid?: boolean;                         // field error, aria-invalid + describedby
  sentTo?: string;                           // shown in the confirmation
  sentAgain?: boolean;                       // "A new link was sent. Use the newest one."
  message?: { title: string; body: string }; // shown above the actions (role="status")
  failure?: { title: string; body: string }; // shown under the form when a send failed
  onGoogle: () => void;
  onEmailChange: (value: string) => void;
  onSend: () => void;                        // form submit
  onSendAgain: () => void;
  onChangeEmail: () => void;                 // back to an empty form, focus the field
}
```

Order: message, Google button, unverified note, "or" divider, then the form (label "Email address", type email, autocomplete email, button "Email me a sign-in link" / "Sending…") or the confirmation ("Check your email", address, "Open it on this device…", Send again, Use a different email). Status changes are in a `role="status"` live region.

## Snapshot page `/__ui/sign-in?mode=light|dark|eink`

Every phase at phone width: idle, opening Google, sending, sent, sent again, address not valid, not sent, back from an old link, cancelled at Google.
