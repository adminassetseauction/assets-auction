"use client";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type { Enquiry, PublicLot, PublicLotDetail, Application, EmdPayment, LotDetail, LotSummary, Person, SavedSearch, Settlement, SoonLot, User, Win } from "./types";

export const useMe = () => useQuery({ queryKey: ["me"], queryFn: () => api<User>("/me"), staleTime: 60_000, retry: false });
export const useLots = () => useQuery({ queryKey: ["lots"], queryFn: () => api<LotSummary[]>("/lots"), refetchInterval: 10_000 });
export const usePublicLots = () => useQuery({ queryKey: ["public-lots"], queryFn: () => api<PublicLot[]>("/public/lots"), refetchInterval: 30_000 });
export const useSoonLots = () => useQuery({ queryKey: ["soon-lots"], queryFn: () => api<SoonLot[]>("/public/lots/soon"), refetchInterval: 60_000 });
export const usePublicLot = (id: number) => useQuery({ queryKey: ["public-lot", id], queryFn: () => api<PublicLotDetail>(`/public/lots/${id}`), refetchInterval: 15_000, retry: false });
export const useEnquiries = (enabled = true) => useQuery({ queryKey: ["admin", "enquiries"], queryFn: () => api<Enquiry[]>("/admin/enquiries"), refetchInterval: 30_000, enabled });
export const useApplications = () => useQuery({ queryKey: ["admin", "applications"], queryFn: () => api<Application[]>("/admin/applications") });
export const usePeople = () => useQuery({ queryKey: ["admin", "people"], queryFn: () => api<Person[]>("/admin/people") });
export const useMyEmd = () => useQuery({ queryKey: ["my-emd"], queryFn: () => api<EmdPayment[]>("/me/emd"), refetchInterval: 15_000 });
export const useMyWins = () => useQuery({ queryKey: ["my-wins"], queryFn: () => api<Win[]>("/me/wins"), refetchInterval: 30_000 });
export const useSearches = () => useQuery({ queryKey: ["searches"], queryFn: () => api<SavedSearch[]>("/me/searches") });
export const useSettlements = () => useQuery({ queryKey: ["admin", "settlements"], queryFn: () => api<Settlement[]>("/admin/settlements") });
export const useEmdPayments = () => useQuery({ queryKey: ["admin", "emd"], queryFn: () => api<EmdPayment[]>("/admin/emd") });

/**
 * Live lot data. Opens the server's event stream, keeps the newest snapshot, and remembers how far the
 * server clock is from this device's clock so countdowns match for everyone.
 */
export function useLotStream(id: number) {
  const [lot, setLot] = useState<LotDetail | null>(null);
  const [offset, setOffset] = useState(0);
  const [state, setState] = useState<"connecting" | "live" | "missing">("connecting");
  const [updatedAt, setUpdatedAt] = useState(0), [tick, setTick] = useState(0);
  const prev = useRef<LotDetail | null>(null);
  useEffect(() => {
    const es = new EventSource(`/api/lots/${id}/stream`);
    es.onmessage = (e) => {
      const next = JSON.parse(e.data) as LotDetail;
      setOffset(next.now - Date.now());
      prev.current = next;
      setLot(next);
      setUpdatedAt(Date.now());
      setState("live");
    };
    es.onerror = () => {
      // The browser reconnects by itself; only a lot that never loaded counts as missing.
      if (!prev.current) fetch(`/api/lots/${id}`).then((r) => { if (r.status === 404) { setState("missing"); es.close(); } });
    };
    return () => es.close();
  }, [id, tick]);
  // Reconnecting makes the server send a fresh snapshot straight away.
  return { lot, offset, state, updatedAt, refresh: () => setTick((t) => t + 1) };
}

export function useInvalidate() {
  const qc = useQueryClient();
  return (...keys: string[][]) => keys.forEach((k) => qc.invalidateQueries({ queryKey: k }));
}

export function useToggleWatch() {
  const inv = useInvalidate();
  return useMutation({ mutationFn: (id: number) => api<{ watching: boolean }>(`/lots/${id}/watch`, { method: "POST", body: {} }), onSuccess: () => inv(["lots"]) });
}
