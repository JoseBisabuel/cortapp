"use client";

import * as React from "react";
import { useActionState } from "react";
import { ArrowDown, ArrowUp, Check, Pencil, Trash2, X } from "lucide-react";

import { createCategory, deleteCategory, moveCategory, renameCategory } from "@/lib/actions/tienda";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FormMessage, SubmitButton } from "@/components/form-bits";

interface CategoryRow {
  id: string;
  name: string;
  productCount: number;
}

export function CategoryManager({ categories }: { categories: CategoryRow[] }) {
  const [state, action, pending] = useActionState(createCategory, undefined);
  const formRef = React.useRef<HTMLFormElement>(null);

  React.useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  return (
    <div className="flex flex-col gap-6">
      <form ref={formRef} action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field id="name" label="Nueva categoría" required maxLength={60} placeholder="Máquinas, Cuchillas, Capas..." className="flex-1" />
        <SubmitButton pending={pending}>Agregar</SubmitButton>
      </form>
      {state?.error && <FormMessage state={state} />}

      {categories.length === 0 ? (
        <p className="rounded-[var(--radius-brand-md)] border border-dashed border-brand-border bg-white p-8 text-center text-sm text-brand-muted">
          Aún no tienes categorías. Con una sola, tus clientes ven los productos directo; con varias, eligen primero la categoría.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-brand-border rounded-[var(--radius-brand-md)] border border-brand-border bg-white">
          {categories.map((category, index) => (
            <CategoryItem
              key={category.id}
              category={category}
              isFirst={index === 0}
              isLast={index === categories.length - 1}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function CategoryItem({ category, isFirst, isLast }: { category: CategoryRow; isFirst: boolean; isLast: boolean }) {
  const [editing, setEditing] = React.useState(false);
  const [name, setName] = React.useState(category.name);
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  function run(task: () => Promise<{ error?: string; ok?: boolean } | void>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await task();
      if (result?.error) setError(result.error);
      else after?.();
    });
  }

  function remove() {
    const warning =
      category.productCount > 0
        ? `¿Eliminar «${category.name}»? Sus ${category.productCount} producto(s) NO se borran: quedan sin categoría.`
        : `¿Eliminar «${category.name}»?`;
    if (window.confirm(warning)) run(() => deleteCategory(category.id));
  }

  return (
    <li className="flex flex-col gap-1 p-3">
      <div className="flex items-center gap-2">
        {editing ? (
          <>
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={60}
              aria-label="Nombre de la categoría"
              className="flex-1"
              autoFocus
            />
            <Button type="button" size="icon" variant="ghost" aria-label="Guardar nombre" disabled={pending} onClick={() => run(() => renameCategory(category.id, name), () => setEditing(false))}>
              <Check aria-hidden="true" />
            </Button>
            <Button type="button" size="icon" variant="ghost" aria-label="Cancelar" onClick={() => { setName(category.name); setEditing(false); setError(null); }}>
              <X aria-hidden="true" />
            </Button>
          </>
        ) : (
          <>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-brand-ink">{category.name}</p>
              <p className="text-xs text-brand-muted">{category.productCount} producto(s)</p>
            </div>
            <Button type="button" size="icon" variant="ghost" aria-label={`Subir ${category.name}`} disabled={pending || isFirst} onClick={() => run(() => moveCategory(category.id, "up"))}>
              <ArrowUp aria-hidden="true" />
            </Button>
            <Button type="button" size="icon" variant="ghost" aria-label={`Bajar ${category.name}`} disabled={pending || isLast} onClick={() => run(() => moveCategory(category.id, "down"))}>
              <ArrowDown aria-hidden="true" />
            </Button>
            <Button type="button" size="icon" variant="ghost" aria-label={`Cambiar nombre de ${category.name}`} onClick={() => setEditing(true)}>
              <Pencil aria-hidden="true" />
            </Button>
            <Button type="button" size="icon" variant="ghost" aria-label={`Eliminar ${category.name}`} disabled={pending} onClick={remove} className="text-brand-danger">
              <Trash2 aria-hidden="true" />
            </Button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-brand-danger">
          {error}
        </p>
      )}
    </li>
  );
}
