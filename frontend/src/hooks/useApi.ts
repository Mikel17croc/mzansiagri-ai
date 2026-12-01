import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { api, ApiError } from "@/services/api";
import { useToast } from "@/components/ui/toast";
import type { Page } from "@/types";

type P = Record<string, string | number | boolean | null | undefined>;

export function usePage<T>(key: string, path: string, params: P) {
  return useQuery({ queryKey: [key, params], queryFn: () => api.get<Page<T>>(path, params), placeholderData: keepPreviousData });
}

export function useGet<T>(key: string, path: string, params?: P, enabled = true) {
  return useQuery({ queryKey: [key, params], queryFn: () => api.get<T>(path, params), enabled });
}

/** Mutation that invalidates the given query keys and shows toasts. */
export function useSave<TBody, TOut = unknown>(
  fn: (b: TBody) => Promise<TOut>,
  opts: { invalidate: string[]; success?: string; onDone?: (o: TOut) => void },
) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: fn,
    onSuccess: (o) => {
      opts.invalidate.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      if (opts.success) toast.success(opts.success);
      opts.onDone?.(o);
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : "Something went wrong."),
  });
}

/** Map backend 422 field errors onto react-hook-form (best effort). */
export function fieldErrors(e: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (e instanceof ApiError) e.details?.forEach((d) => { if (d.field) out[d.field] = d.message; });
  return out;
}
