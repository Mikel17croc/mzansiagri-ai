import { useQuery } from "@tanstack/react-query";
import * as React from "react";
import { api } from "@/services/api";
import type { Farm, Page } from "@/types";

interface FarmState { farms: Farm[]; farmId: string | undefined; setFarmId: (id: string | undefined) => void; loading: boolean; error: unknown; current?: Farm }
const Ctx = React.createContext<FarmState | null>(null);
const KEY = "mzansiagri.farm";

export function FarmProvider({ children }: { children: React.ReactNode }) {
  const q = useQuery({ queryKey: ["farms"], queryFn: () => api.get<Page<Farm>>("/farms", { page_size: 100 }) });
  const farms = q.data?.items ?? [];
  const [farmId, setFarmIdState] = React.useState<string | undefined>(() => {
    try { return localStorage.getItem(KEY) ?? undefined; } catch { return undefined; }
  });
  // If the stored farm no longer exists (deleted / other account), fall back to "all farms"
  const valid = farmId && farms.some((f) => f.id === farmId) ? farmId : undefined;
  const setFarmId = (id: string | undefined) => {
    setFarmIdState(id);
    try { id ? localStorage.setItem(KEY, id) : localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
  };
  return <Ctx.Provider value={{ farms, farmId: valid, setFarmId, loading: q.isLoading, error: q.error, current: farms.find((f) => f.id === valid) }}>{children}</Ctx.Provider>;
}

export function useFarms() {
  const c = React.useContext(Ctx);
  if (!c) throw new Error("useFarms must be used within FarmProvider");
  return c;
}
