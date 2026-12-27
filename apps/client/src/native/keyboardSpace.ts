/**
 * Spec 132: keeps the app above the on-screen keyboard where the browser does not shrink the page
 * itself (the viewport tag's interactive-widget covers the ones that do, and then nothing is
 * measured here). The covered height goes into --nr-keyboard, which app.css takes off ion-app.
 */

/** Less than this is a browser toolbar moving, not a keyboard. */
const SMALLEST_KEYBOARD = 100;

const NOT_TYPED_INTO = ['button', 'checkbox', 'color', 'file', 'radio', 'range', 'reset', 'submit'];

const typedInto = (el: Element | null): el is HTMLElement =>
  el instanceof HTMLTextAreaElement ||
  (el instanceof HTMLInputElement && !NOT_TYPED_INTO.includes(el.type));

export function startKeyboardSpace(win: Window = window): () => void {
  const viewport = win.visualViewport;
  if (!viewport) return () => {};
  const root = win.document.documentElement;
  let shown = 0;

  const show = (covered: number) => {
    if (covered === shown) return;
    shown = covered;
    if (covered) {
      root.style.setProperty('--nr-keyboard', `${covered}px`);
      root.dataset.keyboard = 'open';
    } else {
      root.style.removeProperty('--nr-keyboard');
      delete root.dataset.keyboard;
    }
  };

  const measure = () => {
    const field = win.document.activeElement;
    // Times the scale, so zooming in with two fingers is not read as a keyboard.
    const covered = Math.round(root.clientHeight - viewport.height * viewport.scale);
    if (!typedInto(field) || covered < SMALLEST_KEYBOARD) return show(0);
    const changed = covered !== shown;
    show(covered);
    // iPhone scrolls the whole page to reveal the box; the app now fits, so put it back.
    if (viewport.offsetTop > 0) win.scrollTo(0, 0);
    if (changed) field.scrollIntoView({ block: 'nearest' });
  };
  // Focus moves before the new element is active; look after it has.
  const later = () => queueMicrotask(measure);

  viewport.addEventListener('resize', measure);
  viewport.addEventListener('scroll', measure);
  win.document.addEventListener('focusin', measure);
  win.document.addEventListener('focusout', later);
  return () => {
    viewport.removeEventListener('resize', measure);
    viewport.removeEventListener('scroll', measure);
    win.document.removeEventListener('focusin', measure);
    win.document.removeEventListener('focusout', later);
    show(0);
  };
}
