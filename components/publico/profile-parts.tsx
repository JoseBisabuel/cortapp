import Image from "next/image";
import Link from "next/link";
import { CalendarCheck, MessageCircle, Navigation, Phone, Scissors, ShoppingBag, Store, UserRound } from "lucide-react";

import { getBrands } from "@/lib/brands";
import { formatMinutesOfDay, WEEKDAYS } from "@/lib/dates";
import type { PublicProfile } from "@/lib/public-profile";
import { whatsappLink } from "@/lib/whatsapp";
import { Gallery } from "@/components/publico/gallery";
import { ShareButton } from "@/components/publico/share-button";
import { FacebookIcon, InstagramIcon, TikTokIcon } from "@/components/publico/social-icons";

/** Piezas compartidas por las pantallas públicas (tienda y agendar). */

export function ProfileHero({ p, compact = false }: { p: PublicProfile; compact?: boolean }) {
  const { org } = p;
  return (
    <header className="relative isolate overflow-hidden">
      {org.cover_url ? (
        <Image src={org.cover_url} alt="" fill priority sizes="100vw" className="-z-10 object-cover" />
      ) : (
        <div className="-z-10 absolute inset-0" style={{ background: "radial-gradient(ellipse at 20% 0%, color-mix(in srgb, var(--accent) 35%, transparent), transparent 60%)" }} />
      )}
      <div className="pub-hero-fade absolute inset-0 -z-10" />
      <div className={`animate-rise mx-auto flex max-w-2xl flex-col items-center gap-4 px-5 text-center ${compact ? "pb-6 pt-10" : "pb-8 pt-16 sm:pt-24"}`}>
        <Link href={`/${org.slug}`} aria-label={`Inicio de ${org.name}`}>
          {org.logo_url ? (
            <Image
              src={org.logo_url}
              alt={`Logo de ${org.name}`}
              width={96}
              height={96}
              className={`${compact ? "h-16 w-16" : "h-24 w-24"} rounded-full border-2 border-[var(--accent)] object-cover shadow-lg`}
            />
          ) : (
            <span className={`${compact ? "h-16 w-16" : "h-24 w-24"} flex items-center justify-center rounded-full border-2 border-[var(--accent)] bg-black/40`}>
              <Scissors className="pub-accent h-8 w-8" aria-hidden="true" />
            </span>
          )}
        </Link>
        <div>
          <p className={`font-display font-bold leading-tight ${compact ? "text-3xl" : "text-4xl sm:text-5xl"}`}>{org.name}</p>
          {org.tagline && !compact && <p className="pub-muted mt-2 text-lg">{org.tagline}</p>}
        </div>
        {p.hasHours && (
          <p className="inline-flex items-center gap-2 rounded-full border border-[var(--pub-line)] bg-black/40 px-4 py-1.5 text-sm" role="status">
            <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${p.status.open ? "pub-dot-open bg-green-400" : "bg-red-400"}`} />
            {p.status.label}
          </p>
        )}
      </div>
    </header>
  );
}

/** "Hoy estamos cerrados" y avisos importantes. */
export function NoticeBanners({ p }: { p: PublicProfile }) {
  return (
    <>
      {p.closedReason && (
        <div role="status" className="rounded-[18px] border border-red-400/60 bg-red-500/15 p-4 text-center">
          <p className="font-display text-xl font-bold">Hoy estamos cerrados</p>
          {p.closedReason.includes(":") && <p className="pub-muted mt-1 text-sm">{p.closedReason.split(":").slice(1).join(":").trim()}</p>}
          <p className="pub-muted mt-1 text-sm">Puedes reservar para otro día.</p>
        </div>
      )}
      {p.important.map((a) => (
        <div key={a.id} role="status" className="rounded-[18px] border border-[var(--accent)] p-4" style={{ background: "color-mix(in srgb, var(--accent) 18%, var(--pub-card))" }}>
          <p className="font-display text-lg font-bold">{a.title}</p>
          {a.body && <p className="mt-1 whitespace-pre-line text-sm">{a.body}</p>}
        </div>
      ))}
    </>
  );
}

/** Botones rápidos. En cada pantalla, el botón principal lleva a la otra. */
export function QuickActions({ p, screen }: { p: PublicProfile; screen: "tienda" | "agendar" }) {
  const { org, sede, client } = p;
  const mapQuery = encodeURIComponent([sede.address, org.name].filter(Boolean).join(", "));
  const socials = [
    { url: org.instagram_url, label: "Instagram", Icon: InstagramIcon },
    { url: org.tiktok_url, label: "TikTok", Icon: TikTokIcon },
    { url: org.facebook_url, label: "Facebook", Icon: FacebookIcon },
  ].filter((s) => s.url);

  return (
    <nav aria-label="Acciones rápidas" className="animate-rise flex flex-wrap justify-center gap-2" style={{ animationDelay: "80ms" }}>
      {screen === "tienda" ? (
        <Link href={`/${org.slug}/agendar`} className="pub-btn pub-btn-primary">
          <CalendarCheck className="h-4 w-4" aria-hidden="true" />
          Agendar cita
        </Link>
      ) : (
        p.hasStore && (
          <Link href={`/${org.slug}`} className="pub-btn">
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            Tienda
          </Link>
        )
      )}
      {sede.whatsapp && (
        <a href={whatsappLink(sede.whatsapp, `Hola, quiero información en ${org.name}`)} target="_blank" rel="noopener noreferrer" className="pub-btn">
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          WhatsApp
        </a>
      )}
      {sede.phone && (
        <a href={`tel:${sede.phone}`} className="pub-btn">
          <Phone className="h-4 w-4" aria-hidden="true" />
          Llamar
        </a>
      )}
      {sede.address && (
        <a href={`https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`} target="_blank" rel="noopener noreferrer" className="pub-btn">
          <Navigation className="h-4 w-4" aria-hidden="true" />
          Cómo llegar
        </a>
      )}
      {socials.map(({ url, label, Icon }) => (
        <a key={label} href={url!} target="_blank" rel="noopener noreferrer" className="pub-btn">
          <Icon />
          {label}
        </a>
      ))}
      <ShareButton title={org.name} />
      {client ? (
        <Link href={`/${org.slug}/mi-cuenta`} className="pub-btn">
          <UserRound className="h-4 w-4" aria-hidden="true" />
          Hola, {client.fullName.split(" ")[0]}
        </Link>
      ) : (
        <Link href={`/login?barberia=${org.slug}`} className="pub-btn">
          <UserRound className="h-4 w-4" aria-hidden="true" />
          Ingresar o crear cuenta
        </Link>
      )}
      {getBrands(org.id).length > 0 && (
        <Link href={`/${org.slug}/marcas`} className="pub-btn">
          <Store className="h-4 w-4" aria-hidden="true" />
          Nuestras marcas
        </Link>
      )}
    </nav>
  );
}

/** Banner grande para ir a la tienda (en la pantalla de agendar). */
export function StoreBanner({ slug }: { slug: string }) {
  return (
    <section
      aria-labelledby="tienda-banner-title"
      className="relative overflow-hidden rounded-[18px] border border-[var(--accent)] p-5 sm:p-6"
      style={{ background: "linear-gradient(135deg, color-mix(in srgb, var(--accent) 32%, var(--pub-card)) 0%, var(--pub-card) 70%)" }}
    >
      <ShoppingBag aria-hidden="true" className="pub-accent absolute -right-4 -top-4 h-28 w-28 rotate-12 opacity-15" />
      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="tienda-banner-title" className="font-display text-2xl font-bold sm:text-3xl">Visita nuestra tienda</h2>
          <p className="pub-muted mt-1 text-sm">Máquinas, cuchillas y todo para tu estilo. Pídelo por WhatsApp.</p>
        </div>
        <Link href={`/${slug}`} className="pub-btn pub-btn-primary px-6 text-base">
          <ShoppingBag className="h-5 w-5" aria-hidden="true" />
          Ver productos
        </Link>
      </div>
    </section>
  );
}

export function NewsSection({ p }: { p: PublicProfile }) {
  if (p.news.length === 0) return null;
  return (
    <section aria-labelledby="avisos-title" className="flex flex-col gap-3">
      <h2 id="avisos-title" className="font-display text-2xl font-bold">Novedades</h2>
      <ul className="flex flex-col gap-3">
        {p.news.map((a) => (
          <li key={a.id} className="pub-card flex gap-4 overflow-hidden p-4">
            {a.image_url && <Image src={a.image_url} alt="" width={96} height={96} className="h-24 w-24 shrink-0 rounded-xl object-cover" />}
            <div className="min-w-0">
              {a.kind === "promo" && <p className="pub-accent text-xs font-semibold uppercase tracking-wider">Promoción</p>}
              <p className="font-semibold">{a.title}</p>
              {a.body && <p className="pub-muted mt-1 whitespace-pre-line text-sm">{a.body}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function GallerySection({ p }: { p: PublicProfile }) {
  if (p.gallery.length === 0) return null;
  return (
    <section aria-labelledby="galeria-title" className="pub-card p-5 sm:p-6">
      <h2 id="galeria-title" className="font-display mb-4 text-2xl font-bold">Galería</h2>
      <Gallery photos={p.gallery.map((ph) => ({ id: ph.id, url: ph.url, caption: ph.caption, category: ph.category }))} />
    </section>
  );
}

export function TeamSection({ p }: { p: PublicProfile }) {
  if (p.barberos.length === 0) return null;
  return (
    <section aria-labelledby="barberos-title" className="pub-card p-5 sm:p-6">
      <h2 id="barberos-title" className="font-display text-2xl font-bold">{p.barberos.length > 1 ? "Nuestro equipo" : "Tu barbero"}</h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        {p.barberos.map((b) => (
          <li key={b.id} className="flex items-start gap-3">
            {b.avatar_url ? (
              <Image src={b.avatar_url} alt="" width={64} height={64} className="h-16 w-16 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[var(--pub-card-2)]">
                <Scissors className="pub-accent h-6 w-6" aria-hidden="true" />
              </span>
            )}
            <div>
              <p className="font-semibold">{b.full_name}</p>
              {b.specialties && <p className="pub-accent text-xs">{b.specialties}</p>}
              {b.bio && <p className="pub-muted mt-1 text-sm">{b.bio}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function HoursSection({ p }: { p: PublicProfile }) {
  if (!p.hasHours) return null;
  return (
    <section aria-labelledby="horarios-title" className="pub-card p-5 sm:p-6">
      <h2 id="horarios-title" className="font-display text-2xl font-bold">Horarios de atención</h2>
      <dl className="mt-4 flex flex-col gap-2 text-sm">
        {WEEKDAYS.map((day) => {
          const windows = [...(p.windowsByWeekday[day.value] ?? [])].sort((a, b) => a.startMin - b.startMin);
          return (
            <div key={day.value} className="flex justify-between gap-4">
              <dt className="pub-muted">{day.label}</dt>
              <dd className="text-right">
                {windows.length === 0 ? "Cerrado" : windows.map((w) => `${formatMinutesOfDay(w.startMin)} – ${formatMinutesOfDay(w.endMin)}`).join(" · ")}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

export function LocationSection({ p }: { p: PublicProfile }) {
  const { org, sede } = p;
  if (!sede.address) return null;
  const mapQuery = encodeURIComponent([sede.address, org.name].filter(Boolean).join(", "));
  return (
    <section aria-labelledby="ubicacion-title" className="pub-card overflow-hidden">
      <div className="p-5 sm:p-6">
        <h2 id="ubicacion-title" className="font-display text-2xl font-bold">Ubicación</h2>
        <p className="pub-muted mt-1 text-sm">{sede.address}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <a href={`https://www.google.com/maps/dir/?api=1&destination=${mapQuery}`} target="_blank" rel="noopener noreferrer" className="pub-btn">
            <Navigation className="h-4 w-4" aria-hidden="true" /> Google Maps
          </a>
          <a href={`https://waze.com/ul?q=${mapQuery}&navigate=yes`} target="_blank" rel="noopener noreferrer" className="pub-btn">
            Waze
          </a>
        </div>
      </div>
      <iframe
        title={`Mapa de ${org.name}`}
        src={`https://www.google.com/maps?q=${mapQuery}&output=embed`}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="h-64 w-full border-0"
      />
    </section>
  );
}

export function LegalLinks({ slug }: { slug: string }) {
  return (
    <p className="pub-muted text-center text-sm">
      <a href={`/${slug}/reglas`} className="underline">
        Reglas de la barbería
      </a>
      {" · "}
      <a href={`/${slug}/privacidad`} className="underline">
        Política de tratamiento de datos
      </a>
    </p>
  );
}
