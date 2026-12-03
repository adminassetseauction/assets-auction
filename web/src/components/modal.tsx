"use client";
import { useEffect, useRef, type ReactNode } from "react";

/**
 * A modal built on the native <dialog>: focus is trapped inside, Esc closes, and focus goes back to the
 * control that opened it. If that control is gone (a button that disables itself after use), focus goes to
 * `fallbackFocus` instead of dropping to the top of the page.
 */
const PLACE = {
  center: "m-auto rounded-m max-lg:mx-0 max-lg:mb-0 max-lg:mt-auto max-lg:max-h-[90dvh] max-lg:w-full max-lg:max-w-full max-lg:overflow-y-auto max-lg:rounded-b-none max-lg:rounded-t-[16px]", // a sheet from the bottom on phones
  bottom: "mx-0 mb-0 mt-auto max-h-[85dvh] w-full max-w-full rounded-t-[16px] overflow-y-auto", // a sheet that rises from the bottom (phones)
  left: "my-0 ml-0 h-dvh max-h-dvh w-[86%] max-w-[360px] overflow-y-auto", // a drawer from the left (phone menu)
  full: "m-0 h-dvh max-h-dvh w-full max-w-full flex-col open:flex", // a whole screen (phone filters); the children scroll themselves
};

export function Modal({ open, onClose, title, children, footer, fallbackFocus, wide, place = "center" }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; fallbackFocus?: string; wide?: boolean; place?: keyof typeof PLACE }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) {
      d.close();
      requestAnimationFrame(() => {
        if (!document.activeElement || document.activeElement === document.body) (fallbackFocus ? document.querySelector<HTMLElement>(fallbackFocus) : document.getElementById("main"))?.focus();
      });
    }
  }, [open, fallbackFocus]);
  return (
    <dialog ref={ref} aria-labelledby="modal-title" onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={`${PLACE[place]} ${place !== "center" ? "" : wide ? "w-[min(1100px,calc(100vw-32px))]" : "w-[min(520px,calc(100vw-32px))]"} bg-sheet p-0 text-ink shadow-pop backdrop:bg-[rgba(8,12,24,.6)]`}>
      {open && place === "full" ? (
        <>
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-line pl-4 pr-2">
            <h2 id="modal-title" className="text-xl">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 place-items-center rounded-full bg-paper text-lg">✕</button>
          </div>
          <div className="flex min-h-0 flex-1">{children}</div>
          {footer && <div className="flex shrink-0 gap-2 border-t border-line bg-sheet px-4 py-2 pb-[calc(.5rem+env(safe-area-inset-bottom))]">{footer}</div>}
        </>
      ) : open && (
        <>
          <div className="p-6">
            {/* sheets and drawers start on the title, so a search box inside does not pop the phone keyboard open */}
            <h2 id="modal-title" tabIndex={place === "center" ? undefined : -1} className="mb-3 text-lg outline-none">{title}</h2>
            {children}
          </div>
          {footer && <div className={`flex flex-wrap justify-end gap-2 bg-paper px-6 py-4 ${place === "bottom" ? "sticky bottom-0" : place === "center" ? "max-lg:sticky max-lg:bottom-0" : ""}`}>{footer}</div>}
        </>
      )}
    </dialog>
  );
}
