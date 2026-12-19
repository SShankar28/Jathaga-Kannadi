/**
 * usePrint.tsx – prints a dedicated print view with the browser's own print / "Save as PDF"
 * (build spec §10: no jsPDF – it breaks Tamil conjunct letters).
 *
 * print(title) mounts <PrintPortal> content at the end of <body>, marks <body> as printing (print.css
 * then hides the on-screen app), sets document.title to the suggested file name, waits for fonts
 * and calls window.print(). Everything is restored on "afterprint". Nothing is stored anywhere.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function usePrint() {
  const [title, setTitle] = useState<string | null>(null);

  useEffect(() => {
    if (title === null) return;
    const oldTitle = document.title;
    let cancelled = false;
    const restore = () => {
      document.title = oldTitle;
      document.body.classList.remove('printing');
    };
    const done = () => {
      restore();
      setTitle(null);
    };
    document.title = title;
    document.body.classList.add('printing');
    window.addEventListener('afterprint', done, { once: true });
    // Let the print view lay out and its fonts load before opening the print dialog.
    void document.fonts.ready.then(() => {
      if (!cancelled) requestAnimationFrame(() => window.print());
    });
    return () => {
      cancelled = true;
      window.removeEventListener('afterprint', done);
      restore();
    };
  }, [title]);

  return { printing: title !== null, print: (fileTitle: string) => setTitle(fileTitle) };
}

/** Renders its children outside the app, only for printing. */
export function PrintPortal({ children }: { children: ReactNode }) {
  return createPortal(<div className="print-root">{children}</div>, document.body);
}
