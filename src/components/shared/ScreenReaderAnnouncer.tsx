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
    const handler = (ev: AnnouncementEvent) => {
      if (ev.politeness === 'assertive') {
        setAssertiveText('');
        window.requestAnimationFrame(() => setAssertiveText(ev.message));
      } else {
        setPoliteText('');
        window.requestAnimationFrame(() => setPoliteText(ev.message));
      }
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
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
