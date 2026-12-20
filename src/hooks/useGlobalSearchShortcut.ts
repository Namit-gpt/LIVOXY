import {useEffect, useRef} from 'react';

export const GLOBAL_SEARCH_INPUT_SELECTOR = '[data-global-search-input="true"]';

export function isApplePlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as Navigator & {userAgentData?: {platform?: string}};
  const platform = nav.userAgentData?.platform || navigator.platform || navigator.userAgent || '';
  return /mac|iphone|ipad|ipod/i.test(platform);
}

export function getSearchShortcutLabel(): string {
  return isApplePlatform() ? '⌘K' : 'Ctrl+K';
}

export function focusGlobalSearchInput(selectExisting = false): boolean {
  if (typeof document === 'undefined') return false;
  const input = document.querySelector<HTMLInputElement>(GLOBAL_SEARCH_INPUT_SELECTOR);
  if (!input) return false;
  input.focus({preventScroll: true});
  if (selectExisting && input.value.length > 0) {
    input.select();
  }
  return document.activeElement === input;
}

interface UseGlobalSearchShortcutOptions {
  isOpen: boolean;
  onOpenAndFocus: () => void;
  onFocusExisting: () => void;
  onClose: () => void;
  onEscape: () => void;
}

/**
 * Registers a capture-phase window keyboard listener for Cmd+K / Ctrl+K
 * so global search can always be opened and focused from any view or input,
 * even when the command palette is not currently visible.
 */
export function useGlobalSearchShortcut({
  isOpen,
  onOpenAndFocus,
  onFocusExisting,
  onClose,
  onEscape,
}: UseGlobalSearchShortcutOptions): void {
  const stateRef = useRef({
    isOpen,
    onOpenAndFocus,
    onFocusExisting,
    onClose,
    onEscape,
  });
  stateRef.current = {
    isOpen,
    onOpenAndFocus,
    onFocusExisting,
    onClose,
    onEscape,
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;

      const isSearchShortcut =
        (e.metaKey || e.ctrlKey) &&
        !e.altKey &&
        !e.shiftKey &&
        (e.key.toLowerCase() === 'k' || e.code === 'KeyK');

      if (isSearchShortcut) {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;

        const current = stateRef.current;
        if (!current.isOpen) {
          current.onOpenAndFocus();
          return;
        }

        const input = document.querySelector<HTMLInputElement>(GLOBAL_SEARCH_INPUT_SELECTOR);
        if (input && document.activeElement !== input) {
          current.onFocusExisting();
        } else {
          current.onClose();
        }
        return;
      }

      if (e.key === 'Escape' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        stateRef.current.onEscape();
      }
    };

    window.addEventListener('keydown', onKeyDown, {capture: true});
    return () => window.removeEventListener('keydown', onKeyDown, {capture: true});
  }, []);
}
