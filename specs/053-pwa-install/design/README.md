# Spec 053 design

Mockup artifact: https://claude.ai/artifact/5TPspWAaEdpSTGP2rL296o (published Dec 12 2026, sent to the coordinator before the code field was built).

| Screen | Files | What changed |
|--------|-------|--------------|
| Sign-in, email sent, code field empty | `signin-code-empty-{phone,desktop}-{light,dark,eink}.png` | "Check your email" now says a link and a 6-digit code were sent, and offers "Code from the email" with a primary "Sign in with code" button above "Send again" and "Use a different email". |
| Sign-in, wrong code | `signin-code-error-{phone,desktop}-{light,dark,eink}.png` | The code didn't work: a plain-words error under the field. |
| App icon | `app-icon.png` | Serif "N" (Literata 700, #f1f2ee) on true black. The native apps still carry the framework's placeholder icon, so there was no app icon to match. |

Drawn on the real sign-in page with the design system's own input, button and error styles.
