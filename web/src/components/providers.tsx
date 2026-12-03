"use client";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

type ToastKind = "info" | "ok" | "bad";
interface Toast { id: number; text: string; kind: ToastKind }
interface Ui {
  toast: (text: string, kind?: ToastKind) => void;
  /** Screen-reader announcement. Use for changes worth hearing (outbid, closing soon), never for clock ticks. */
  announce: (text: string) => void;
}
const UiContext = createContext<Ui>({ toast: () => {}, announce: () => {} });
export const useUi = () => useContext(UiContext);

let seq = 0;

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 5_000, refetchOnWindowFocus: false, retry: 1 } } }));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [live, setLive] = useState("");

  const toast = useCallback((text: string, kind: ToastKind = "info") => {
    const id = ++seq;
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);
  const announce = useCallback((text: string) => { setLive(""); setTimeout(() => setLive(text), 50); }, []);
  const ui = useMemo(() => ({ toast, announce }), [toast, announce]);

  return (
    <QueryClientProvider client={client}>
      <UiContext.Provider value={ui}>
        {children}
        <div role="status" aria-live="polite" className="sr-only">{live}</div>
        <div className="pointer-events-none fixed inset-x-4 bottom-4 z-50 grid justify-items-end gap-2">
          {toasts.map((t) => (
            <div key={t.id} className={`pointer-events-auto flex max-w-[420px] items-center gap-3 rounded-m px-4 py-3 text-sm shadow-pop animate-[toast-in_.25s_ease-out] ${t.kind === "bad" ? "bg-brick text-on-sem" : t.kind === "ok" ? "bg-leaf text-on-sem" : "bg-ink text-on-ink"}`}>
              {t.text}
            </div>
          ))}
        </div>
      </UiContext.Provider>
    </QueryClientProvider>
  );
}
