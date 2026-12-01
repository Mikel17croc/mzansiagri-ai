import { useNavigate } from "react-router-dom";
import { AnimalForm } from "@/components/AnimalForm";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState, PageHeader, Spinner } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { useFarms } from "@/contexts/FarmContext";
import { Tractor } from "lucide-react";

export default function AddLivestock() {
  const { farms, loading } = useFarms();
  const nav = useNavigate();
  if (loading) return <Spinner />;
  if (!farms.length) return <EmptyState icon={Tractor} title="Add a farm first" text="Animals belong to a farm." action={<Button asChild><Link to="/app/farms?new=1">Add farm</Link></Button>} />;
  return (
    <>
      <PageHeader title="Add animal" subtitle="Register a new animal. Only the animal ID and sex are required." />
      <Card className="max-w-3xl"><CardBody><AnimalForm onDone={(a) => nav(`/app/livestock/${a.id}`)} /></CardBody></Card>
    </>
  );
}
