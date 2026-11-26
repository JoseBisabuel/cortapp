"use client";

import * as React from "react";
import { useActionState } from "react";

import { updateBrand } from "@/lib/actions/barberia";
import { THEME_PRESETS, isHexColor } from "@/lib/theme";
import { Field, FormMessage, SubmitButton, TextArea } from "@/components/form-bits";
import { DEFAULT_WHATSAPP_TEMPLATE, WHATSAPP_VARIABLES } from "@/lib/whatsapp-templates";
import { ImageUploader } from "@/components/image-uploader";
import { Label } from "@/components/ui/label";

interface BrandFormProps {
  organizationId: string;
  name: string;
  tagline: string | null;
  themeColor: string;
  logoUrl: string | null;
  coverUrl: string | null;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  facebookUrl: string | null;
  whatsappTemplate: string | null;
}

export function BrandForm(props: BrandFormProps) {
  const [state, action, pending] = useActionState(updateBrand, undefined);
  const [color, setColor] = React.useState(props.themeColor);

  return (
    <form action={action} className="flex flex-col gap-5">
      <Field id="name" label="Nombre de la barbería" defaultValue={props.name} required maxLength={120} />
      <Field id="tagline" label="Eslogan" defaultValue={props.tagline ?? ""} maxLength={120} help="Una frase corta que aparece bajo el nombre." />

      <div className="flex flex-col gap-2">
        <Label htmlFor="themeColor">Color principal</Label>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Colores sugeridos">
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setColor(preset)}
              aria-label={`Usar el color ${preset}`}
              aria-pressed={color.toLowerCase() === preset.toLowerCase()}
              className="h-8 w-8 rounded-full border-2 border-white ring-1 ring-brand-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand aria-pressed:ring-2 aria-pressed:ring-brand-ink"
              style={{ backgroundColor: preset }}
            />
          ))}
        </div>
        <div className="flex items-center gap-3">
          <input
            id="themeColor"
            name="themeColor"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            maxLength={7}
            className="h-10 w-32 rounded-[var(--radius-brand-sm)] border border-brand-border bg-white px-3 font-mono text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            aria-describedby="themeColor-help"
          />
          <span
            className="h-10 w-10 rounded-[var(--radius-brand-sm)] border border-brand-border"
            style={{ backgroundColor: isHexColor(color) ? color : "transparent" }}
            aria-hidden="true"
          />
        </div>
        <p id="themeColor-help" className="text-xs text-brand-muted">
          Elige uno sugerido o escribe un código hexadecimal como #D4A24C. Es el color de tu panel y el acento de tu perfil público.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <ImageUploader name="logoUrl" label="Logo" organizationId={props.organizationId} folder="marca" initialUrl={props.logoUrl} maxSize={512} square />
        <ImageUploader name="coverUrl" label="Foto de portada" organizationId={props.organizationId} folder="marca" initialUrl={props.coverUrl} maxSize={1600} aspect="16/7" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field id="instagramUrl" label="Instagram" type="url" defaultValue={props.instagramUrl ?? ""} placeholder="https://instagram.com/..." />
        <Field id="tiktokUrl" label="TikTok" type="url" defaultValue={props.tiktokUrl ?? ""} placeholder="https://tiktok.com/@..." />
        <Field id="facebookUrl" label="Facebook" type="url" defaultValue={props.facebookUrl ?? ""} placeholder="https://facebook.com/..." />
      </div>

      <TextArea
        id="whatsappTemplate"
        label="Mensaje de WhatsApp al agendar"
        rows={8}
        maxLength={800}
        defaultValue={props.whatsappTemplate ?? DEFAULT_WHATSAPP_TEMPLATE}
        help={`El cliente lo envía a tu WhatsApp al confirmar su cita (gratis, sin API). Variables: ${WHATSAPP_VARIABLES.join(" ")}`}
      />

      <FormMessage state={state} />
      <div>
        <SubmitButton pending={pending}>Guardar</SubmitButton>
      </div>
    </form>
  );
}
