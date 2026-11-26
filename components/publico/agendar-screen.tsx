import { formatMobile } from "@/lib/phone";
import type { PublicProfile } from "@/lib/public-profile";
import { whatsappLink } from "@/lib/whatsapp";
import { BookingFlow } from "@/components/publico/booking-flow";
import {
  GallerySection,
  HoursSection,
  LegalLinks,
  LocationSection,
  NewsSection,
  NoticeBanners,
  ProfileHero,
  QuickActions,
  StoreBanner,
  TeamSection,
} from "@/components/publico/profile-parts";
import { PublicShell } from "@/components/publico/shell";
import { StoreBottomBar } from "@/components/tienda/bottom-bar";

/**
 * Pantalla de AGENDAR: reserva, equipo, horarios y ubicación, con un banner
 * para ir a la tienda. Si la barbería no tiene tienda, es su portada (y
 * muestra también novedades y galería).
 */
export function AgendarScreen({ p, isHome }: { p: PublicProfile; isHome: boolean }) {
  const { org, sede, client } = p;
  return (
    <PublicShell themeColor={p.org.theme_color}>
      <main>
        <ProfileHero p={p} compact={!isHome} />
        <div className="mx-auto flex max-w-2xl flex-col gap-6 px-5 pb-12">
          <NoticeBanners p={p} />
          <QuickActions p={p} screen="agendar" />
          {p.hasStore && <StoreBanner slug={org.slug} />}

          <BookingFlow
            slug={org.slug}
            sedeId={sede.id}
            sedeName={sede.name}
            hasHours={p.hasHours}
            client={client ? { name: client.fullName, phone: client.phone ? formatMobile(client.phone).replace("+54 9 ", "") : "" } : null}
            whatsappUrl={sede.whatsapp ? whatsappLink(sede.whatsapp, `Hola ${org.name}, quiero pedir un turno.`) : null}
            services={p.services}
            barberos={p.barberos}
            maxDaysAhead={p.settings.max_days_ahead}
            turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null}
          />

          {isHome && <NewsSection p={p} />}
          {isHome && <GallerySection p={p} />}
          <TeamSection p={p} />
          <HoursSection p={p} />
          <LocationSection p={p} />
          <LegalLinks slug={org.slug} />
        </div>
      </main>
      <StoreBottomBar slug={org.slug} screen="agendar" hasStore={p.hasStore} />
    </PublicShell>
  );
}
