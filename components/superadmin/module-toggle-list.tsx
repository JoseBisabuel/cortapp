"use client";

import * as React from "react";

import { toggleModule } from "@/lib/actions/superadmin";
import { Switch } from "@/components/ui/switch";

interface ModuleItem {
  id: string;
  name: string;
  description: string | null;
  enabled: boolean;
}

export function ModuleToggleList({
  organizationId,
  modules,
}: {
  organizationId: string;
  modules: ModuleItem[];
}) {
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  function onToggle(moduleId: string, enabled: boolean) {
    setError(null);
    startTransition(async () => {
      const result = await toggleModule(organizationId, moduleId, enabled);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {modules.map((mod) => (
        <div key={mod.id} className="flex items-center justify-between gap-4">
          <div>
            <p id={`mod-${mod.id}`} className="text-sm font-medium text-brand-ink">
              {mod.name}
            </p>
            {mod.description && <p className="text-xs text-brand-muted">{mod.description}</p>}
          </div>
          <Switch
            aria-labelledby={`mod-${mod.id}`}
            checked={mod.enabled}
            disabled={pending}
            onCheckedChange={(checked) => onToggle(mod.id, checked)}
          />
        </div>
      ))}
      {error && (
        <p role="alert" className="text-sm text-brand-danger">
          {error}
        </p>
      )}
    </div>
  );
}
