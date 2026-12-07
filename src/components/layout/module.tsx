import Link from "next/link";
import { CalendarRange, Lock } from "lucide-react";
import { Alert, Card, EmptyState, PageHeader, buttonClass } from "@/components/ui";
import type { Edition } from "@/lib/editions";

export function ModulePage({ title, edition, actions, children }: { title: string; edition: Edition | null; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <PageHeader title={title} subtitle={edition ? edition.name : "Aucune édition"} actions={edition ? actions : undefined} />
      <div className="flex flex-col gap-5 p-5 md:p-8">
        {!edition ? (
          <Card>
            <EmptyState
              icon={<CalendarRange />}
              title="Aucune édition"
              description="Toutes les données sont rattachées à une édition du forum. Un administrateur doit d'abord en créer une."
              action={
                <Link href="/parametres/editions" className={buttonClass()}>
                  Voir les éditions
                </Link>
              }
            />
          </Card>
        ) : (
          <>
            {edition.status === "archived" && (
              <Alert tone="info">
                <span className="inline-flex items-center gap-2">
                  <Lock className="size-4" /> Édition archivée : consultation en lecture seule.
                </span>
              </Alert>
            )}
            {children}
          </>
        )}
      </div>
    </>
  );
}
