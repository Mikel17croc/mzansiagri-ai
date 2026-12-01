import { Select } from "@/components/ui/form";
import { useFarms } from "@/contexts/FarmContext";

export function FarmSelect({ allowAll = true }: { allowAll?: boolean }) {
  const { farms, farmId, setFarmId } = useFarms();
  if (farms.length <= 1 && !allowAll) return null;
  if (farms.length === 0) return null;
  return (
    <Select aria-label="Select farm" className="w-auto max-w-[14rem]" value={farmId ?? ""} onChange={(e) => setFarmId(e.target.value || undefined)}>
      {allowAll && <option value="">All farms</option>}
      {farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
    </Select>
  );
}
