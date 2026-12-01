import { Sprout } from "lucide-react";
import * as React from "react";
import { supabase } from "@/lib/supabase";

/** photo_url stores a storage path in the private bucket; display uses a short-lived signed URL. */
export function AnimalPhoto({ path, className = "h-40 w-40" }: { path: string | null; className?: string }) {
  const [url, setUrl] = React.useState<string>();
  React.useEffect(() => {
    let alive = true;
    setUrl(undefined);
    if (path) supabase.storage.from("livestock-photos").createSignedUrl(path, 3600).then(({ data }) => { if (alive) setUrl(data?.signedUrl); });
    return () => { alive = false; };
  }, [path]);
  if (!path || !url) return <div className={`${className} flex items-center justify-center rounded-xl bg-forest-50`} aria-label="No photo"><Sprout className="h-10 w-10 text-forest/40" /></div>;
  return <img src={url} alt="Animal" className={`${className} rounded-xl object-cover`} />;
}

export async function uploadAnimalPhoto(farmId: string, file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Photo must be a JPG, PNG or WebP image.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Photo must be smaller than 5 MB.");
  const ext = file.type.split("/")[1];
  const path = `${farmId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("livestock-photos").upload(path, file, { contentType: file.type });
  if (error) throw new Error("Photo upload failed. Please try again.");
  return path;
}
