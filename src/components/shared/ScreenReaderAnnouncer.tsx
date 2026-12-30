import { useEffect, useState } from 'react';

type Politeness = 'polite' | 'assertive';

interface AnnouncementEvent {
  message: string;
  politeness: Politeness;
  nonce: number;
}

const listeners = new Set<(event: AnnouncementEvent) => void>();
let announcementNonce = 0;

/**
 * Announces transient UI state changes (toasts, quiz feedback, Silent Hand alerts,
 * step transitions) to screen readers via a persistent polite/assertive live region.
 */
export function announceToScreenReader(message: string, politeness: Politeness = 'polite'): void {
  const cleaned = message.trim();
  if (!cleaned) return;
  announcementNonce += 1;
  const payload: AnnouncementEvent = {
    message: cleaned,
    politeness,
    nonce: announcementNonce,
  };
  for (const listener of listeners) {
    listener(payload);
  }
}

export function ScreenReaderAnnouncer() {
  const [politeText, setPoliteText] = useState('');
  const [assertiveText, setAssertiveText] = useState('');

  useEffect(() => {
    let politeRafId: number | null = null;
    let assertiveRafId: number | null = null;

    const handler = (ev: AnnouncementEvent) => {
      if (ev.politeness === 'assertive') {
        if (assertiveRafId !== null) window.cancelAnimationFrame(assertiveRafId);
        setAssertiveText('');
        assertiveRafId = window.requestAnimationFrame(() => {
          assertiveRafId = null;
          setAssertiveText(ev.message);
        });
      } else {
        if (politeRafId !== null) window.cancelAnimationFrame(politeRafId);
        setPoliteText('');
        politeRafId = window.requestAnimationFrame(() => {
          politeRafId = null;
          setPoliteText(ev.message);
        });
      }
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
      if (politeRafId !== null) window.cancelAnimationFrame(politeRafId);
      if (assertiveRafId !== null) window.cancelAnimationFrame(assertiveRafId);
    };
  }, []);

  return (
    <div className="sr-only" aria-hidden={false}>
      <div role="status" aria-live="polite" aria-atomic="true">
        {politeText}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true">
        {assertiveText}
      </div>
    </div>
  );
}
