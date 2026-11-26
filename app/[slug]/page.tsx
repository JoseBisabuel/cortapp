import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronRight, MessageCircle, Navigation, Phone, Scissors, ShoppingBag, UserRound } from "lucide-react";

import { BookingFlow } from "@/components/publico/booking-flow";
import { SedeSelector } from "@/components/publico/sede-selector";
import { ShareButton } from "@/components/publico/share-button";
import { PublicShell } from "@/components/publico/shell";
import { FacebookIcon, InstagramIcon, TikTokIcon } from "@/components/publico/social-icons";
import { nowMs } from "@/lib/clock";
import { formatMinutesOfDay, WEEKDAYS } from "@/lib/dates";
import { computeOpenStatus } from "@/lib/open-status";
import {
  getAgendaSettings,
  getPublicBarberos,
  getPublicOrganization,
  getPublicSedes,
  getPublicServices,
  getSedeSchedule,
} from "@/lib/public-data";
import { getClientSession } from "@/lib/client-session";
import { getActiveAnnouncements, getClosedToday, getGallery } from "@/lib/content-data";
import { isPublicModuleEnabled } from "@/lib/public-modules";
import { Gallery } from "@/components/publico/gallery";
import { getPublicCatalog, isStoreEnabled, pickFeatured } from "@/lib/store-data";
import { formatMobile } from "@/lib/phone";
import { whatsappLink } from "@/lib/whatsapp";
import { AgendaBanner } from "@/components/tienda/agenda-banner";
import { StoreBottomBar } from "@/components/tienda/bottom-bar";
import { ProductCard } from "@/components/tienda/product-card";
import type { HourWindow } from "@/lib/availability";

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const org = await getPublicOrganization(slug.toLowerCase());
  if (!org || !org.is_active) return { title: "Barbería no disponible" };

  const description = org.tagline ?? `Agenda tu cita en ${org.name}. Servicios, horarios y ubicación.`;
  return {
    title: org.name,
    description,
    openGraph: { title: org.name, description, type: "website", locale: "es_AR" },
  };
}

const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

export default async function PublicProfilePage({ params, searchParams }: PageProps<"/[slug]">) {
  const { slug: rawSlug } = await params;
  const query = await searchParams;
  const org = await getPublicOrganization(rawSlug.toLowerCase());
  if (!org) notFound();

  // Barbería desactivada: solo se muestra el aviso.
  if (!org.is_active) {
    return (
      <PublicShell themeColor={org.theme_color}>
        <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
          <Scissors className="pub-accent h-10 w-10" aria-hidden="true" />
          <h1 className="font-display text-3xl font-bold">{org.name}</h1>
          <p className="pub-muted">Esta barbería está temporalmente no disponible. Vuelve a intentarlo más tarde.</p>
        </main>
      </PublicShell>
    );
  }

  const sedes = await getPublicSedes(org.id);
  const requested = Array.isArray(query.sede) ? query.sede[0] : query.sede;
  const sede = sedes.find((s) => s.id === requested) ?? sedes[0];

  if (!sede) {
    return (
      <PublicShell themeColor={org.theme_color}>
        <main className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
          <h1 className="font-display text-3xl font-bold">{org.name}</h1>
          <p className="pub-muted">Muy pronto abriremos la agenda en línea.</p>
        </main>
      </PublicShell>
    );
  }

  const [services, barberos, schedule, settings, storeOn, client, newsOn, galleryOn, closedReason] = await Promise.all([
    getPublicServices(org.id, sede.id),
    getPublicBarberos(org.id, sede.id),
    getSedeSchedule(sede.id),
    getAgendaSettings(org.id),
    isStoreEnabled(org.id),
    getClientSession(org.id),
    isPublicModuleEnabled(org.id, "noticias"),
    isPublicModuleEnabled(org.id, "galeria"),
    getClosedToday(org.id),
  ]);
  const [announcements, gallery] = await Promise.all([
    newsOn ? getActiveAnnouncements(org.id) : Promise.resolve([]),
    galleryOn ? getGallery(org.id) : Promise.resolve([]),
  ]);
  const important = announcements.filter((a) => a.kind === "importante");
  const news = announcements.filter((a) => a.kind !== "importante");
  // Tienda: si está contratada y tiene productos, la portada muestra los destacados.
  const catalog = storeOn ? await getPublicCatalog(org.id) : null;
  const featured = catalog ? pickFeatured(catalog.products) : [];
  const hasStore = Boolean(catalog && catalog.products.length > 0);

  const windowsByWeekday: Partial<Record<number, HourWindow[]>> = {};
  for (const h of schedule.hours) {
    (windowsByWeekday[h.weekday] ??= []).push({ startMin: toMinutes(h.start_time), endMin: toMinutes(h.end_time) });
  }
  const hasHours = schedule.hours.length > 0;
  const status = computeOpenStatus(
    windowsByWeekday,
    schedule.blocks.map((b) => ({ start: new Date(b.starts_at).getTime(), end: new Date(b.ends_at).getTime() })),
    nowMs()
  );

  const mapQuery = encodeURIComponent([sede.address, org.name].filter(Boolean).join(", "));
  const socials = [
    { url: org.instagram_url, label: "Instagram", Icon: InstagramIcon },
    { url: org.tiktok_url, label: "TikTok", Icon: TikTokIcon },
    { url: org.facebook_url, label: "Facebook", Icon: FacebookIcon },
  ].filter((s) => s.url);

  return (
    <PublicShell themeColor={org.theme_color}>
      <main>
        {/* Encabezado */}
        <header className="relative isolate overflow-hidden">
          {org.cover_url ? (
            <Image src={org.cover_url} alt="" fill priority sizes="100vw" className="-z-10 object-cover" />
          ) : (
            <div className="-z-10 absolute inset-0" style={{ background: "radial-gradient(ellipse at 20% 0%, color-mix(in srgb, var(--accent) 35%, transparent), transparent 60%)" }} />
          )}
          <div className="pub-hero-fade absolute inset-0 -z-10" />
          <div className="animate-rise mx-auto flex max-w-2xl flex-col items-center gap-4 px-5 pb-8 pt-16 text-center sm:pt-24">
            {org.logo_url ? (
              <Image src={org.logo_url} alt={`Logo de ${org.name}`} width={96} height={96} className="h-24 w-24 rounded-full border-2 border-[var(--accent)] object-cover shadow-lg" />
            ) : (
              <span className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-[var(--accent)] bg-black/40">
                <Scissors className="pub-accent h-9 w-9" aria-hidden="true" />
              </span>
            )}
            <div>
              <h1 className="font-display text-4xl font-bold leading-tight sm:text-5xl">{org.name}</h1>
              {org.tagline && <p className="pub-muted mt-2 text-lg">{org.tagline}</p>}
            </div>
            {hasHours && (
              <p
                className="inline-flex items-center gap-2 rounded-full border border-[var(--pub-line)] bg-black/40 px-4 py-1.5 text-sm"
                role="status"
              >
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full ${status.open ? "pub-dot-open bg-green-400" : "bg-red-400"}`}
                />
                {status.label}
              </p>
            )}
          </div>
        </header>

        <div className="mx-auto flex max-w-2xl flex-col gap-6 px-5 pb-12">
          {/* Cerrado hoy y avisos importantes */}
          {closedReason && (
            <div role="status" className="rounded-[18px] border border-red-400/60 bg-red-500/15 p-4 text-center">
              <p className="font-display text-xl font-bold">Hoy estamos cerrados</p>
              {closedReason.includes(":") && <p className="pub-muted mt-1 text-sm">{closedReason.split(":").slice(1).join(":").trim()}</p>}
              <p className="pub-muted mt-1 text-sm">Puedes reservar para otro día.</p>
            </div>
          )}
          {important.map((a) => (
            <div key={a.id} role="status" className="rounded-[18px] border border-[var(--accent)] p-4" style={{ background: "color-mix(in srgb, var(--accent) 18%, var(--pub-card))" }}>
              <p className="font-display text-lg font-bold">{a.title}</p>
              {a.body && <p className="mt-1 whitespace-pre-line text-sm">{a.body}</p>}
            </div>
          ))}

          {/* Botones rápidos */}
          <nav aria-label="Acciones rápidas" className="animate-rise flex flex-wrap justify-center gap-2" style={{ animationDelay: "80ms" }}>
            <a href="#agendar" className="pub-btn pub-btn-primary">
              <Scissors className="h-4 w-4" aria-hidden="true" />
              Agendar cita
            </a>
            {hasStore && (
              <Link href={`/${org.slug}/tienda`} className="pub-btn">
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                Tienda
              </Link>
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
          </nav>

          {sedes.length > 1 && <SedeSelector sedes={sedes.map((s) => ({ id: s.id, name: s.name, address: s.address }))} selectedId={sede.id} />}

          {hasStore && featured.length > 0 && (
            <section aria-labelledby="tienda-title" className="flex flex-col gap-4">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="pub-accent text-sm font-semibold uppercase tracking-wider">Tienda</p>
                  <h2 id="tienda-title" className="font-display text-2xl font-bold">Productos para tu estilo</h2>
                </div>
                <Link href={`/${org.slug}/tienda`} className="pub-accent inline-flex shrink-0 items-center gap-1 text-sm font-semibold hover:underline">
                  Ver todo
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {featured.map((product) => (
                  <ProductCard key={product.id} slug={org.slug} product={product} />
                ))}
              </ul>
            </section>
          )}

          {hasStore && <AgendaBanner slug={org.slug} onPage />}

          <BookingFlow
            slug={org.slug}
            sedeId={sede.id}
            sedeName={sede.name}
            hasHours={hasHours}
            client={client ? { name: client.fullName, phone: client.phone ? formatMobile(client.phone).replace("+54 9 ", "") : "" } : null}
            whatsappUrl={sede.whatsapp ? whatsappLink(sede.whatsapp, `Hola ${org.name}, quiero pedir un turno.`) : null}
            services={services}
            barberos={barberos}
            maxDaysAhead={settings.max_days_ahead}
            turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null}
          />

          {/* Avisos y promociones */}
          {news.length > 0 && (
            <section aria-labelledby="avisos-title" className="flex flex-col gap-3">
              <h2 id="avisos-title" className="font-display text-2xl font-bold">Novedades</h2>
              <ul className="flex flex-col gap-3">
                {news.map((a) => (
                  <li key={a.id} className="pub-card flex gap-4 overflow-hidden p-4">
                    {a.image_url && (
                      <Image src={a.image_url} alt="" width={96} height={96} className="h-24 w-24 shrink-0 rounded-xl object-cover" />
                    )}
                    <div className="min-w-0">
                      {a.kind === "promo" && <p className="pub-accent text-xs font-semibold uppercase tracking-wider">Promoción</p>}
                      <p className="font-semibold">{a.title}</p>
                      {a.body && <p className="pub-muted mt-1 whitespace-pre-line text-sm">{a.body}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Galería */}
          {gallery.length > 0 && (
            <section aria-labelledby="galeria-title" className="pub-card p-5 sm:p-6">
              <h2 id="galeria-title" className="font-display mb-4 text-2xl font-bold">Galería</h2>
              <Gallery photos={gallery.map((p) => ({ id: p.id, url: p.url, caption: p.caption, category: p.category }))} />
            </section>
          )}

          {/* Barberos */}
          {barberos.length > 0 && (
            <section aria-labelledby="barberos-title" className="pub-card p-5 sm:p-6">
              <h2 id="barberos-title" className="font-display text-2xl font-bold">{barberos.length > 1 ? "Nuestro equipo" : "Tu barbero"}</h2>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                {barberos.map((b) => (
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
          )}

          {/* Horarios */}
          {hasHours && (
            <section aria-labelledby="horarios-title" className="pub-card p-5 sm:p-6">
              <h2 id="horarios-title" className="font-display text-2xl font-bold">Horarios de atención</h2>
              <dl className="mt-4 flex flex-col gap-2 text-sm">
                {WEEKDAYS.map((day) => {
                  const windows = [...(windowsByWeekday[day.value] ?? [])].sort((a, b) => a.startMin - b.startMin);
                  return (
                    <div key={day.value} className="flex justify-between gap-4">
                      <dt className="pub-muted">{day.label}</dt>
                      <dd className="text-right">
                        {windows.length === 0
                          ? "Cerrado"
                          : windows.map((w) => `${formatMinutesOfDay(w.startMin)} – ${formatMinutesOfDay(w.endMin)}`).join(" · ")}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </section>
          )}

          {/* Ubicación */}
          {sede.address && (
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
                title={`Mapa de ${sede.name}`}
                src={`https://www.google.com/maps?q=${mapQuery}&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-64 w-full border-0"
              />
            </section>
          )}

          {/* Reglas y datos */}
          <p className="pub-muted text-center text-sm">
            <a href={`/${org.slug}/reglas`} className="underline">Reglas de la barbería</a>
            {" · "}
            <a href={`/${org.slug}/privacidad`} className="underline">Política de tratamiento de datos</a>
          </p>
        </div>
      </main>
      <StoreBottomBar slug={org.slug} />
    </PublicShell>
  );
}
