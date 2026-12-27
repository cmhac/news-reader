import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { toView } from '../feed/model';
import { NewsletterLine } from './NewsletterLine';
import { AT, letter } from '../../tests/entries';

const show = (over: { is_read?: boolean; item_hidden?: boolean } = {}) => {
  const onOpen = vi.fn();
  const onMenu = vi.fn();
  const item = toView({ ...letter('n', 1), ...over }, new Date(AT));
  render(<NewsletterLine item={item} onOpen={onOpen} onMenu={onMenu} />);
  return { onOpen, onMenu, line: screen.getByRole('button') };
};

describe('NewsletterLine', () => {
  it('says what it is, whether it is unread, who it is from and its subject', () => {
    const { line } = show();
    expect(line).toHaveTextContent(/^Newsletter Unread\s*Model Notes\s*Letter n$/);
    expect(line).toHaveAttribute('data-read', 'false');
  });

  it('opens, and has the item menu by right click, the menu key and Shift+F10', () => {
    const { line, onOpen, onMenu } = show();
    fireEvent.click(line);
    expect(onOpen).toHaveBeenCalledTimes(1);
    fireEvent.contextMenu(line);
    fireEvent.keyDown(line, { key: 'ContextMenu' });
    fireEvent.keyDown(line, { key: 'F10', shiftKey: true });
    expect(onMenu).toHaveBeenCalledTimes(3);
    fireEvent.keyDown(line, { key: 'F10' });
    fireEvent.keyDown(line, { key: 'a' });
    expect(onMenu).toHaveBeenCalledTimes(3);
  });

  it('is drawn read once read, and marked when hidden', () => {
    const { line } = show({ is_read: true });
    expect(line).toHaveTextContent(/^Newsletter\s*Model Notes/);
    expect(line).toHaveAttribute('data-read', 'true');
  });

  it('marks a hidden one', () => {
    const { line } = show({ item_hidden: true });
    expect(line).toHaveTextContent(/^Newsletter\s*Hidden\s*Model Notes/);
    expect(line.querySelector('[data-icon]')).not.toBeNull();
  });
});
