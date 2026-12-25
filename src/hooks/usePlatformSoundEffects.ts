import { useEffect } from 'react';
import { magicSoundFx } from '../utils/magicSoundFx';

/**
 * Attaches lightweight, throttled platform-wide interactive sound effects
 * across both Student and Teacher views. Respects Mute, Sound Disabled,
 * Volume (0–100%), Teacher Silent Lab Mode, and elements marked data-custom-sfx="true".
 */
export function usePlatformSoundEffects(): void {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let lastPlayedAt = 0;

    const shouldSkip = (el: HTMLElement | null): boolean => {
      if (!el) return true;
      if (el.closest('[data-custom-sfx="true"]')) return true;
      if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return true;
      return false;
    };

    const handleClick = (event: MouseEvent) => {
      if (magicSoundFx.isMuted()) return;
      const target = event.target as HTMLElement | null;
      const interactive = target?.closest('button, a[href], [role="tab"], [role="menuitem"]') as HTMLElement | null;
      if (shouldSkip(interactive)) return;

      const now = Date.now();
      if (now - lastPlayedAt < 65) return;
      lastPlayedAt = now;

      const role = interactive!.getAttribute('role');
      if (role === 'tab' || interactive!.hasAttribute('data-pathway-step')) {
        magicSoundFx.playTabSwitch();
      } else {
        magicSoundFx.playButtonClick();
      }
    };

    const handleChange = (event: Event) => {
      if (magicSoundFx.isMuted()) return;
      const target = event.target as HTMLInputElement | HTMLSelectElement | null;
      if (shouldSkip(target)) return;
      const now = Date.now();
      if (now - lastPlayedAt < 65) return;
      lastPlayedAt = now;

      if (target instanceof HTMLInputElement && (target.type === 'checkbox' || target.type === 'radio')) {
        magicSoundFx.playToggle(target.checked);
      } else if (target instanceof HTMLSelectElement) {
        magicSoundFx.playTabSwitch();
      }
    };

    document.addEventListener('click', handleClick, { capture: true, passive: true });
    document.addEventListener('change', handleChange, { capture: true, passive: true });
    return () => {
      document.removeEventListener('click', handleClick, { capture: true });
      document.removeEventListener('change', handleChange, { capture: true });
    };
  }, []);
}
