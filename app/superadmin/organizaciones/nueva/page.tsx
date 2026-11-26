import { CreateOrganizationForm } from "@/components/superadmin/create-organization-form";

export default function NewOrganizationPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-brand-ink">Nueva barbería</h1>
        <p className="text-sm text-brand-muted">
          Se crea con una sede principal y la agenda activa. Los demás módulos los activas después.
        </p>
      </div>
      <CreateOrganizationForm />
    </div>
  );
}
