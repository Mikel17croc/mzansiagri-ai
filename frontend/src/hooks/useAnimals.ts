import { useQuery } from "@tanstack/react-query";
import { api } from "@/services/api";
import type { Animal, Page } from "@/types";

/** Loads every animal (all pages) so records can show tags/names instead of IDs. */
export function useAnimals(farmId?: string, status?: string) {
  const q = useQuery({
    queryKey: ["livestock", "all", farmId, status],
    queryFn: async () => {
      const out: Animal[] = [];
      for (let page = 1; page <= 20; page++) {
        const r = await api.get<Page<Animal>>("/livestock", { farm_id: farmId, status, page, page_size: 100, sort: "tag_id" });
        out.push(...r.items);
        if (out.length >= r.total) break;
      }
      return out;
    },
  });
  const list = q.data ?? [];
  const map = new Map(list.map((a) => [a.id, a]));
  const label = (id?: string | null) => { const a = id ? map.get(id) : undefined; return a ? `${a.tag_id}${a.name ? ` · ${a.name}` : ""}` : "Unknown"; };
  return { ...q, list, map, label };
}
