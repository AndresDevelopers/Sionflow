"use client";

import { useSyncExternalStore } from "react";
import { format } from "date-fns";
import { History } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/auth-context";
import { useI18n } from "@/contexts/i18n-context";
import {
  readSyncHistory,
  subscribeSyncHistory,
  type SyncHistoryEntry,
  type SyncHistorySource,
} from "@/lib/sync-history";

const EMPTY_ENTRIES: SyncHistoryEntry[] = [];

/** Colección de Firestore → clave i18n de la sección/zona de la app */
const COLLECTION_SECTION_KEY: Record<string, string> = {
  c_miembros: "Members",
  c_anotaciones: "Dashboard",
  c_ministracion: "Ministering",
  c_ministracion_distritos: "Ministering",
  c_ministracion_entrevistas: "Ministering",
  c_ministracion_historial: "Ministering",
  c_actividades: "Activities",
  c_servicios: "Service",
  c_obra_misional_asignaciones: "Missionary Work",
  c_obra_misional_investigadores: "Missionary Work",
  c_obra_misional_amigos_conversos: "Missionary Work",
  c_obra_misional_imagenes: "Missionary Work",
  c_futuros_miembros: "Missionary Work",
  c_observaciones_salud: "Observations",
  c_cumpleanos: "Birthdays",
  c_bautismos: "Members",
  c_fs_capacitaciones: "FamilySearch",
  c_fs_pendientes: "FamilySearch",
  c_fs_anotaciones: "FamilySearch",
  c_conversos: "Converts",
  c_conversos_info: "Converts",
};

function useSyncHistory(barrioOrg: string | null | undefined) {
  return useSyncExternalStore(
    (onStoreChange) => subscribeSyncHistory(barrioOrg, onStoreChange),
    () => readSyncHistory(barrioOrg),
    () => EMPTY_ENTRIES
  );
}

export function SyncHistoryDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const { barrioOrg } = useAuth();
  const entries = useSyncHistory(barrioOrg);

  const sourceLabel = (source: SyncHistorySource) =>
    source === "manual"
      ? t("syncStatus.manual")
      : t("syncStatus.automatic");

  const changeLabel = (changeType?: string) => {
    switch (changeType) {
      case "create":
        return t("syncStatus.history.created");
      case "delete":
        return t("syncStatus.history.deleted");
      case "update":
        return t("syncStatus.history.updatedRecord");
      default:
        return t("syncStatus.history.changed");
    }
  };

  const describe = (entry: SyncHistoryEntry) => {
    const sectionKey = entry.collection
      ? COLLECTION_SECTION_KEY[entry.collection]
      : undefined;
    if (sectionKey) {
      return `${t(sectionKey)} · ${changeLabel(entry.changeType)}`;
    }
    if (entry.collection) {
      return `${t("syncStatus.history.section.other")} · ${changeLabel(entry.changeType)}`;
    }
    if (entry.source === "manual") return t("syncStatus.history.manualRefresh");
    return t("syncStatus.history.automaticRefresh");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] w-full max-w-[95vw] flex-col sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            {t("syncStatus.history.title")}
          </DialogTitle>
          <DialogDescription>
            {t("syncStatus.history.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
          {entries.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t("syncStatus.history.empty")}
            </p>
          ) : (
            <ul className="space-y-3 py-1">
              {entries.map((entry) => (
                <li
                  key={entry.id}
                  className="space-y-1 border-b pb-3 last:border-b-0 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">
                      {format(new Date(entry.at), "dd/MM/yyyy HH:mm:ss")}
                    </span>
                    <Badge
                      variant={entry.source === "manual" ? "default" : "secondary"}
                    >
                      {sourceLabel(entry.source)}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {describe(entry)}
                  </p>
                  {entry.collection && entry.docId ? (
                    <p className="truncate text-xs text-muted-foreground/70">
                      {entry.docId}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
