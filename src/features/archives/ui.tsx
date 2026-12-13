"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui";
import { selectEdition } from "@/features/editions/select-action";

export function ConsultButton({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  if (active) return <span className="text-[12.5px] font-medium text-success">Édition consultée</span>;
  return (
    <Button
      variant="secondary"
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await selectEdition(id);
          if (r.ok) {
            toast.success(r.message);
            router.push("/tableau-de-bord");
          } else toast.error(r.error);
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" /> : <Eye />} Consulter
    </Button>
  );
}
