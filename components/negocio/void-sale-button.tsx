"use client";

import * as React from "react";
import { Ban, Loader2 } from "lucide-react";

import { voidSale } from "@/lib/actions/negocio";
import { Button } from "@/components/ui/button";

export function VoidSaleButton({ saleId }: { saleId: string }) {
  const [pending, startTransition] = React.useTransition();
  const [error, setError] = React.useState<string | null>(null);

  function run() {
    const reason = window.prompt("¿Por qué se anula la venta? (los productos vuelven al stock)");
    if (reason === null) return;
    setError(null);
    startTransition(async () => {
      const result = await voidSale(saleId, reason);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <Button type="button" variant="ghost" className="text-brand-danger" onClick={run} disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Ban aria-hidden="true" />}
        Anular venta
      </Button>
      {error && (
        <p role="alert" className="text-sm text-brand-danger">
          {error}
        </p>
      )}
    </div>
  );
}
