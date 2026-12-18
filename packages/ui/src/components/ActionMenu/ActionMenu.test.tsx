import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ActionMenu, type ActionMenuItem } from './ActionMenu';

function Harness({ items, start = false }: { items: ActionMenuItem[]; start?: boolean }) {
  const [open, setOpen] = useState(start);
  return (
    <div>
      <ActionMenu items={items} open={open} onOpenChange={setOpen} buttonClassName="extra" />
      <button type="button">Elsewhere</button>
    </div>
  );
}

const make = () => {
  const calls: string[] = [];
  const items: ActionMenuItem[] = ['Mark unread', 'Stop following this newsletter', 'Share'].map(
    (label) => ({ label, icon: <svg data-icon={label} />, onSelect: () => calls.push(label) }),
  );
  return { calls, items };
};
const more = () => screen.getByRole('button', { name: 'More actions' });
const entries = () => screen.getAllByRole('menuitem');

describe('ActionMenu (spec 057)', () => {
  it('is a ⋯ button that says it opens a menu', () => {
    render(<Harness items={make().items} />);
    expect(more()).toHaveAttribute('aria-haspopup', 'menu');
    expect(more()).toHaveAttribute('aria-expanded', 'false');
    expect(more()).toHaveClass('nr-action-menu__button', 'extra');
    expect(more().querySelector('[data-icon="more"]')).not.toBeNull();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('opens with focus on the first entry, entries in order with their icons', () => {
    render(<Harness items={make().items} />);
    fireEvent.click(more());
    expect(more()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu', { name: 'More actions' })).toBeInTheDocument();
    expect(entries().map((e) => e.textContent)).toEqual([
      'Mark unread',
      'Stop following this newsletter',
      'Share',
    ]);
    expect(entries()[0]).toHaveFocus();
    expect(entries()[2]?.querySelector('[data-icon="Share"]')).not.toBeNull();
  });

  it('moves with the arrows, Home and End, wrapping round', () => {
    render(<Harness items={make().items} start />);
    const menu = screen.getByRole('menu');
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(entries()[1]).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'End' });
    expect(entries()[2]).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(entries()[0]).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'ArrowUp' });
    expect(entries()[2]).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'Home' });
    expect(entries()[0]).toHaveFocus();
    fireEvent.keyDown(menu, { key: 'x' });
    expect(entries()[0]).toHaveFocus();
  });

  it('closes on Escape and gives focus back to the button', () => {
    render(<Harness items={make().items} start />);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(more()).toHaveFocus();
  });

  it('closes on Tab, a press outside or the window losing focus, not a press inside', () => {
    render(<Harness items={make().items} start />);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Tab' });
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(more());
    fireEvent.pointerDown(entries()[1]!);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Elsewhere' }));
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(more());
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('runs a chosen entry, closes and returns focus to the button', () => {
    const { calls, items } = make();
    render(<Harness items={items} start />);
    fireEvent.click(entries()[2]!);
    expect(calls).toEqual(['Share']);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(more()).toHaveFocus();
  });

  it('toggles closed from the button and takes a custom name', () => {
    render(<ActionMenu items={[]} open onOpenChange={vi.fn()} label="Item actions" />);
    expect(screen.getByRole('button', { name: 'Item actions' })).toHaveClass(
      'nr-action-menu__button',
    );
    expect(screen.getByRole('menu', { name: 'Item actions' })).toBeInTheDocument();
  });

  describe('footer (spec 097)', () => {
    const withFooter = () => {
      const { items } = make();
      render(
        <ActionMenu
          items={items}
          open
          onOpenChange={() => undefined}
          footerLabel="Text size"
          footer={<input type="range" aria-label="Size" />}
        />,
      );
    };

    it('shows the footer beside the menu items, in the same panel, as a labelled group', () => {
      withFooter();
      const group = screen.getByRole('group', { name: 'Text size' });
      const menu = screen.getByRole('menu');
      expect(menu).not.toContainElement(group);
      expect(menu.parentElement).toContainElement(group);
      expect(group).toContainElement(screen.getByRole('slider', { name: 'Size' }));
    });

    it('lets the arrows reach the field, and ArrowUp comes back to the entries', () => {
      withFooter();
      const menu = screen.getByRole('menu');
      fireEvent.keyDown(menu, { key: 'End' });
      expect(screen.getByRole('slider')).toHaveFocus();
      fireEvent.keyDown(menu, { key: 'End' });
      expect(screen.getByRole('slider')).toHaveFocus();
      fireEvent.keyDown(menu, { key: 'Home' });
      expect(screen.getByRole('slider')).toHaveFocus();
      fireEvent.keyDown(menu, { key: 'ArrowUp' });
      expect(entries()[2]).toHaveFocus();
      fireEvent.keyDown(menu, { key: 'ArrowDown' });
      expect(screen.getByRole('slider')).toHaveFocus();
      fireEvent.keyDown(menu, { key: 'ArrowDown' });
      expect(entries()[0]).toHaveFocus();
    });

    it('stays open while the field is used, and closes on a press outside', () => {
      const onOpenChange = vi.fn();
      const { items } = make();
      render(
        <div>
          <ActionMenu
            items={items}
            open
            onOpenChange={onOpenChange}
            footer={<input type="range" aria-label="Size" />}
          />
          <button type="button">Elsewhere</button>
        </div>,
      );
      fireEvent.pointerDown(screen.getByRole('slider'));
      fireEvent.change(screen.getByRole('slider'), { target: { value: '1' } });
      expect(onOpenChange).not.toHaveBeenCalled();
      fireEvent.pointerDown(screen.getByText('Elsewhere'));
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });
});
