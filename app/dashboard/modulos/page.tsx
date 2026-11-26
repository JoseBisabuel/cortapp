import { requireRole } from "@/lib/auth";
import { getModulesWithStatus } from "@/lib/modules";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

// Los módulos los activa NovaStudio; aquí el dueño solo ve cuáles tiene.
export default async function ModulesPage() {
  const profile = await requireRole("owner");
  const modules = await getModulesWithStatus(profile.organization_id!);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Módulos</h1>
        <p className="text-sm text-brand-muted">
          Para activar un módulo adicional contacta a NovaStudio.
        </p>
      </div>
      <ul className="flex flex-col gap-3">
        {modules.map((mod) => (
          <li key={mod.id}>
            <Card>
              <CardContent className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-medium text-brand-ink">{mod.name}</p>
                  {mod.description && <p className="text-sm text-brand-muted">{mod.description}</p>}
                </div>
                <Badge variant={mod.enabled ? "success" : "muted"}>
                  {mod.enabled ? "Activo" : "No contratado"}
                </Badge>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
