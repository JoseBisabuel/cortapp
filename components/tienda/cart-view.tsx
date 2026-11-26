"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, Loader2, MessageCircle, Minus, Package, Plus, ShoppingCart, Trash2 } from "lucide-react";

import { placePublicOrder, type OrderSuccess } from "@/lib/actions/public-order";
import { formatMoney } from "@/lib/dates";
import { useCart } from "@/components/tienda/cart";
import { Turnstile } from "@/components/publico/turnstile";

interface CatalogEntry {
  id: string;
  name: string;
  price: number;
  photo: string | null;
  soldOut: boolean;
}

interface CartViewProps {
  slug: string;
  catalog: CatalogEntry[];
  hasWhatsapp: boolean;
  turnstileSiteKey: string | null;
}

export function CartView({ slug, catalog, hasWhatsapp, turnstileSiteKey }: CartViewProps) {
  const cart = useCart();
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [acceptData, setAcceptData] = React.useState(false);
  const [captcha, setCaptcha] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<OrderSuccess | null>(null);

  const byId = React.useMemo(() => new Map(catalog.map((p) => [p.id, p])), [catalog]);

  // Al abrir el carrito se actualizan nombre, precio y foto con los datos de
  // hoy: si el dueño cambió un precio, el cliente ve el real.
  const { replace } = cart;
  const synced = React.useRef(false);
  React.useEffect(() => {
    if (!cart.ready || synced.current) return;
    synced.current = true;
    const next = cart.items.map((item) => {
      const live = byId.get(item.productId);
      return live ? { ...item, name: live.name, price: live.price, photo: live.photo } : item;
    });
    if (JSON.stringify(next) !== JSON.stringify(cart.items)) replace(next);
  }, [cart.ready, cart.items, byId, replace]);

  const unavailable = cart.items.filter((item) => {
    const live = byId.get(item.productId);
    return !live || live.soldOut;
  });

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = await placePublicOrder({
        slug,
        name,
        phone,
        notes,
        items: cart.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        acceptData,
        turnstileToken: captcha ?? "",
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDone(result.data);
      cart.clear();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError("No se pudo conectar. Revisa tu internet e inténtalo de nuevo.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="pub-card flex flex-col items-center gap-4 p-6 text-center" role="status">
        <CheckCircle2 className="h-12 w-12 text-green-400" aria-hidden="true" />
        <div>
          <h2 className="font-display text-2xl font-bold">¡Pedido N.º {done.number} registrado!</h2>
          <p className="pub-muted mt-1 text-sm">
            {done.whatsappUrl
              ? "Último paso: envíalo por WhatsApp para que la barbería lo confirme."
              : "La barbería te contactará para confirmar tu pedido."}
          </p>
        </div>
        <ul className="w-full text-left text-sm">
          {done.items.map((item) => (
            <li key={item.name} className="flex justify-between gap-3 border-b border-[var(--pub-line)] py-2">
              <span>
                {item.quantity} x {item.name}
              </span>
              <span>{formatMoney(item.unitPrice * item.quantity)}</span>
            </li>
          ))}
          <li className="flex justify-between gap-3 pt-3 text-base font-bold">
            <span>Total</span>
            <span className="pub-accent">{formatMoney(done.total)}</span>
          </li>
        </ul>
        {done.whatsappUrl && (
          <a href={done.whatsappUrl} target="_blank" rel="noopener noreferrer" className="pub-btn pub-btn-primary w-full text-base">
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            Enviar pedido por WhatsApp
          </a>
        )}
        <Link href={`/${slug}/tienda`} className="pub-btn w-full">
          Seguir comprando
        </Link>
      </div>
    );
  }

  if (!cart.ready) {
    return (
      <div className="flex justify-center p-10">
        <Loader2 className="pub-muted h-6 w-6 animate-spin" aria-label="Cargando carrito" />
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="pub-card flex flex-col items-center gap-3 p-10 text-center">
        <ShoppingCart className="pub-muted h-10 w-10" aria-hidden="true" />
        <p className="pub-muted">Tu carrito está vacío.</p>
        <Link href={`/${slug}/tienda`} className="pub-btn pub-btn-primary">
          Ver productos
        </Link>
      </div>
    );
  }

  const captchaPending = Boolean(turnstileSiteKey) && !captcha;

  return (
    <div className="flex flex-col gap-6">
      <ul className="pub-card flex flex-col divide-y divide-[var(--pub-line)]">
        {cart.items.map((item) => {
          const live = byId.get(item.productId);
          const blocked = !live || live.soldOut;
          return (
            <li key={item.productId} className="flex gap-3 p-4">
              <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[var(--pub-card-2)]">
                {item.photo ? (
                  <Image src={item.photo} alt="" fill sizes="64px" className="object-cover" />
                ) : (
                  <Package className="pub-muted absolute inset-0 m-auto h-6 w-6" aria-hidden="true" />
                )}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex justify-between gap-2">
                  <p className="font-semibold leading-snug">{item.name}</p>
                  <button
                    type="button"
                    onClick={() => cart.remove(item.productId)}
                    className="pub-muted shrink-0 p-1 hover:text-red-400"
                    aria-label={`Quitar ${item.name} del carrito`}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                {blocked ? (
                  <p className="text-sm text-red-400">{live ? "Agotado: quítalo para continuar." : "Ya no está a la venta: quítalo para continuar."}</p>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center rounded-full border border-[var(--pub-line)] bg-[var(--pub-card-2)]">
                      <button
                        type="button"
                        onClick={() => (item.quantity > 1 ? cart.setQuantity(item.productId, item.quantity - 1) : cart.remove(item.productId))}
                        className="flex h-9 w-9 items-center justify-center"
                        aria-label={`Quitar uno de ${item.name}`}
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span className="min-w-7 text-center text-sm font-semibold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => cart.setQuantity(item.productId, item.quantity + 1)}
                        className="flex h-9 w-9 items-center justify-center"
                        aria-label={`Agregar uno de ${item.name}`}
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <span className="font-semibold">{formatMoney(item.price * item.quantity)}</span>
                  </div>
                )}
              </div>
            </li>
          );
        })}
        <li className="flex justify-between gap-3 p-4 text-lg font-bold">
          <span>Total</span>
          <span className="pub-accent">{formatMoney(cart.total)}</span>
        </li>
      </ul>

      <form onSubmit={submit} className="pub-card flex flex-col gap-4 p-5">
        <h2 className="font-display text-xl font-bold">Tus datos</h2>
        <p className="pub-muted text-sm">
          Los usamos solo para que la barbería confirme tu pedido y coordine la entrega o el retiro.
        </p>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Nombre
          <input className="pub-input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} autoComplete="name" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Celular (WhatsApp)
          <input
            className="pub-input"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            autoComplete="tel"
            placeholder="3456 54-4511"
            aria-describedby="phone-help"
          />
          <span id="phone-help" className="pub-muted text-xs font-normal">Con código de área, sin el 0 ni el 15.</span>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Nota (opcional)
          <textarea
            className="pub-input min-h-20 py-2"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={500}
            placeholder="Ej.: lo retiro el sábado, o envíenlo a domicilio"
          />
        </label>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" checked={acceptData} onChange={(e) => setAcceptData(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]" required />
          <span>
            Autorizo el tratamiento de mis datos según la{" "}
            <a href={`/${slug}/privacidad`} target="_blank" rel="noopener noreferrer" className="pub-accent underline">
              política de tratamiento de datos
            </a>
            .
          </span>
        </label>
        <Turnstile siteKey={turnstileSiteKey} onToken={setCaptcha} />

        {unavailable.length > 0 && (
          <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-300">
            Quita del carrito los productos que ya no están disponibles para continuar.
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="pub-btn pub-btn-primary text-base"
          disabled={submitting || !acceptData || captchaPending || unavailable.length > 0}
        >
          {submitting ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <MessageCircle className="h-5 w-5" aria-hidden="true" />}
          {hasWhatsapp ? "Hacer pedido por WhatsApp" : "Hacer pedido"}
        </button>
        <p className="pub-muted text-center text-xs">El pago se coordina con la barbería al confirmar tu pedido.</p>
      </form>
    </div>
  );
}
