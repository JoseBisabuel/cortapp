"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Gift, Loader2, Minus, Plus, Search, Trash2, X } from "lucide-react";

import { createSale, searchClientsForSale } from "@/lib/actions/negocio";
import { PAYMENT_METHODS } from "@/lib/business";
import { formatMoney } from "@/lib/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { selectClass } from "@/components/form-bits";

interface Option {
  id: string;
  name: string;
  price: number;
}

interface ProductOption extends Option {
  /** null = no controla stock. */
  stock: number | null;
  available: boolean;
}

interface Line {
  key: string;
  kind: "servicio" | "producto";
  id: string;
  name: string;
  price: number;
  quantity: number;
  barberoId: string | null;
  /** Viene de un pedido de la tienda: no se edita. */
  locked?: boolean;
}

interface ClientPick {
  id: string;
  name: string;
  stamps: number;
}

export interface SaleFormProps {
  services: Option[];
  products: ProductOption[];
  barberos: { id: string; full_name: string }[];
  loyalty: { on: boolean; required: number; reward: string };
  appointment?: { id: string; client: ClientPick; barberoId: string; serviceId: string; serviceName: string; price: number } | null;
  order?: { id: string; number: number; customerName: string; items: { productId: string; name: string; price: number; quantity: number }[] } | null;
}

let keySeq = 0;
const newKey = () => `l${++keySeq}`;

export function SaleForm({ services, products, barberos, loyalty, appointment = null, order = null }: SaleFormProps) {
  const router = useRouter();
  const [client, setClient] = React.useState<ClientPick | null>(appointment?.client ?? null);
  const [customerName, setCustomerName] = React.useState(order?.customerName ?? "");
  const [barberoId, setBarberoId] = React.useState<string>(appointment?.barberoId ?? (barberos.length === 1 ? barberos[0].id : ""));
  const [lines, setLines] = React.useState<Line[]>(() => {
    if (appointment) {
      return [{ key: newKey(), kind: "servicio", id: appointment.serviceId, name: appointment.serviceName, price: appointment.price, quantity: 1, barberoId: null }];
    }
    if (order) {
      return order.items.map((i) => ({ key: newKey(), kind: "producto" as const, id: i.productId, name: i.name, price: i.price, quantity: i.quantity, barberoId: null, locked: true }));
    }
    return [];
  });
  const [discount, setDiscount] = React.useState(0);
  const [discountReason, setDiscountReason] = React.useState("");
  const [redeem, setRedeem] = React.useState(false);
  const [notes, setNotes] = React.useState("");
  const [split, setSplit] = React.useState(false);
  const [method1, setMethod1] = React.useState<string>("efectivo");
  const [method2, setMethod2] = React.useState<string>("transferencia");
  const [amount2, setAmount2] = React.useState(0);
  const [cashGiven, setCashGiven] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
  const safeDiscount = Math.min(Math.max(discount, 0), subtotal);
  const total = subtotal - safeDiscount;
  const amount1 = split ? Math.max(total - amount2, 0) : total;
  const canRedeem = loyalty.on && client !== null && client.stamps >= loyalty.required;
  const change = method1 === "efectivo" && !split && Number(cashGiven) > 0 ? Number(cashGiven) - total : null;

  function addLine(kind: "servicio" | "producto", id: string) {
    if (!id) return;
    const source = kind === "servicio" ? services.find((s) => s.id === id) : products.find((p) => p.id === id);
    if (!source) return;
    setLines((current) => {
      const existing = current.find((l) => l.kind === kind && l.id === id && !l.locked);
      if (existing) return current.map((l) => (l === existing ? { ...l, quantity: Math.min(999, l.quantity + 1) } : l));
      return [...current, { key: newKey(), kind, id, name: source.name, price: source.price, quantity: 1, barberoId: null }];
    });
  }

  function setQty(key: string, quantity: number) {
    setLines((current) =>
      quantity <= 0 ? current.filter((l) => l.key !== key) : current.map((l) => (l.key === key ? { ...l, quantity: Math.min(999, quantity) } : l))
    );
  }

  async function submit() {
    setError(null);
    if (lines.length === 0) {
      setError("Agrega al menos un servicio o producto.");
      return;
    }
    setSubmitting(true);
    try {
      const payments = split
        ? [
            { method: method1, amount: amount1 },
            { method: method2, amount: Math.min(amount2, total) },
          ]
        : [{ method: method1, amount: total }];
      const result = await createSale({
        clientId: client?.id ?? null,
        customerName: client ? "" : customerName,
        barberoId: barberoId || null,
        appointmentId: appointment?.id ?? null,
        orderId: order?.id ?? null,
        discount: safeDiscount,
        discountReason: safeDiscount > 0 ? discountReason : "",
        redeemReward: redeem && canRedeem,
        notes,
        items: lines.map((l) => ({ kind: l.kind, id: l.id, quantity: l.quantity, barberoId: l.barberoId })),
        payments,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push(`/dashboard/caja/${result.saleId}?nueva=1`);
    } catch {
      setError("No se pudo conectar. Intenta de nuevo.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <div className="flex flex-col gap-5">
        {/* Cliente */}
        <section className="flex flex-col gap-3 rounded-[var(--radius-brand-md)] border border-brand-border bg-white p-4">
          <h2 className="font-semibold text-brand-ink">Cliente</h2>
          {client ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-medium text-brand-ink">{client.name}</p>
                {loyalty.on && (
                  <p className="text-xs text-brand-muted">
                    {client.stamps >= loyalty.required ? `¡Tiene el premio listo! (${loyalty.reward})` : `${client.stamps}/${loyalty.required} sellos`}
                  </p>
                )}
              </div>
              {!appointment && (
                <Button type="button" variant="ghost" size="sm" onClick={() => { setClient(null); setRedeem(false); }}>
                  <X aria-hidden="true" />
                  Quitar
                </Button>
              )}
            </div>
          ) : (
            <ClientSearch onPick={setClient} customerName={customerName} setCustomerName={setCustomerName} />
          )}
        </section>

        {/* Ítems */}
        <section className="flex flex-col gap-3 rounded-[var(--radius-brand-md)] border border-brand-border bg-white p-4">
          <h2 className="font-semibold text-brand-ink">Qué se cobra</h2>
          {!order && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="add-service">Agregar servicio</Label>
                <select id="add-service" value="" onChange={(e) => addLine("servicio", e.target.value)} className={selectClass}>
                  <option value="">Elegir…</option>
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} · {formatMoney(s.price)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="add-product">Agregar producto</Label>
                <select id="add-product" value="" onChange={(e) => addLine("producto", e.target.value)} className={selectClass}>
                  <option value="">Elegir…</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id} disabled={!p.available || p.stock === 0}>
                      {p.name} · {formatMoney(p.price)}
                      {p.stock !== null ? ` · ${p.stock} en stock` : ""}
                      {!p.available ? " · no disponible" : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {lines.length === 0 ? (
            <p className="text-sm text-brand-muted">Todavía no agregaste nada.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-brand-border">
              {lines.map((line) => (
                <li key={line.key} className="flex flex-wrap items-center gap-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-brand-ink">{line.name}</p>
                    <p className="text-xs text-brand-muted">
                      {line.kind === "servicio" ? "Servicio" : "Producto"} · {formatMoney(line.price)} c/u
                    </p>
                  </div>
                  {line.locked ? (
                    <span className="text-sm text-brand-muted">x{line.quantity}</span>
                  ) : (
                    <div className="inline-flex items-center rounded-[var(--radius-brand-sm)] border border-brand-border">
                      <button type="button" className="p-2" onClick={() => setQty(line.key, line.quantity - 1)} aria-label={`Quitar uno de ${line.name}`}>
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span className="min-w-7 text-center text-sm font-semibold">{line.quantity}</span>
                      <button type="button" className="p-2" onClick={() => setQty(line.key, line.quantity + 1)} aria-label={`Agregar uno de ${line.name}`}>
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  <span className="w-24 text-right font-semibold text-brand-ink">{formatMoney(line.price * line.quantity)}</span>
                  {!line.locked && (
                    <button type="button" onClick={() => setQty(line.key, 0)} className="p-1 text-brand-danger" aria-label={`Quitar ${line.name}`}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="barbero">Lo atendió / vendió (para su comisión)</Label>
            <select id="barbero" value={barberoId} onChange={(e) => setBarberoId(e.target.value)} className={selectClass}>
              <option value="">Nadie en particular</option>
              {barberos.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.full_name}
                </option>
              ))}
            </select>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-[var(--radius-brand-md)] border border-brand-border bg-white p-4">
          <h2 className="font-semibold text-brand-ink">Descuento y notas</h2>
          {canRedeem && (
            <label className="flex items-start gap-2 rounded-[var(--radius-brand-sm)] bg-brand/10 p-3 text-sm text-brand-ink">
              <input type="checkbox" checked={redeem} onChange={(e) => setRedeem(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--color-primary)]" />
              <span>
                <Gift className="mr-1 inline h-4 w-4" aria-hidden="true" />
                Canjear el premio: <strong>{loyalty.reward}</strong>. Se descuentan {loyalty.required} sellos. Si el premio es un servicio
                gratis, pon el descuento por su valor.
              </span>
            </label>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="discount">Descuento ($)</Label>
              <Input id="discount" type="number" min={0} max={subtotal} value={discount || ""} onChange={(e) => setDiscount(Math.round(Number(e.target.value) || 0))} inputMode="numeric" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="discountReason">Motivo del descuento</Label>
              <Input id="discountReason" value={discountReason} onChange={(e) => setDiscountReason(e.target.value)} maxLength={120} disabled={safeDiscount === 0} placeholder="Premio, promoción…" />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="notes">Notas (opcional)</Label>
            <Input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} />
          </div>
        </section>
      </div>

      {/* Resumen y pago */}
      <aside className="flex h-fit flex-col gap-4 rounded-[var(--radius-brand-md)] border border-brand-border bg-white p-4 lg:sticky lg:top-4">
        <dl className="flex flex-col gap-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-brand-muted">Subtotal</dt>
            <dd>{formatMoney(subtotal)}</dd>
          </div>
          {safeDiscount > 0 && (
            <div className="flex justify-between">
              <dt className="text-brand-muted">Descuento</dt>
              <dd>-{formatMoney(safeDiscount)}</dd>
            </div>
          )}
          <div className="flex justify-between border-t border-brand-border pt-2 text-xl font-bold text-brand-ink">
            <dt>Total</dt>
            <dd>{formatMoney(total)}</dd>
          </div>
        </dl>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-brand-ink">Forma de pago</legend>
          <div className="grid grid-cols-2 gap-2">
            {PAYMENT_METHODS.map((m) => (
              <button
                key={m.value}
                type="button"
                aria-pressed={method1 === m.value}
                onClick={() => setMethod1(m.value)}
                className={`rounded-[var(--radius-brand-sm)] border px-2 py-2 text-sm ${
                  method1 === m.value ? "border-brand bg-brand/15 font-semibold text-brand-ink" : "border-brand-border text-brand-muted"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          {split ? (
            <div className="flex flex-col gap-2 rounded-[var(--radius-brand-sm)] bg-black/5 p-3 text-sm">
              <p>
                {PAYMENT_METHODS.find((m) => m.value === method1)?.label}: <strong>{formatMoney(amount1)}</strong>
              </p>
              <div className="flex gap-2">
                <select value={method2} onChange={(e) => setMethod2(e.target.value)} className={selectClass} aria-label="Segunda forma de pago">
                  {PAYMENT_METHODS.filter((m) => m.value !== method1).map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <Input type="number" min={0} max={total} value={amount2 || ""} onChange={(e) => setAmount2(Math.min(Math.round(Number(e.target.value) || 0), total))} aria-label="Monto de la segunda forma de pago" inputMode="numeric" />
              </div>
              <button type="button" className="self-start text-xs underline" onClick={() => { setSplit(false); setAmount2(0); }}>
                Un solo pago
              </button>
            </div>
          ) : (
            <button type="button" className="self-start text-xs text-brand-muted underline" onClick={() => setSplit(true)}>
              Dividir el pago en dos formas
            </button>
          )}
          {method1 === "efectivo" && !split && (
            <div className="flex items-end gap-2">
              <label className="flex flex-1 flex-col gap-1 text-sm text-brand-ink">
                Paga con ($)
                <Input type="number" min={0} value={cashGiven} onChange={(e) => setCashGiven(e.target.value)} inputMode="numeric" />
              </label>
              {change !== null && (
                <p className={`pb-2 text-sm font-semibold ${change < 0 ? "text-brand-danger" : "text-brand-success"}`}>
                  {change < 0 ? `Faltan ${formatMoney(-change)}` : `Vuelto: ${formatMoney(change)}`}
                </p>
              )}
            </div>
          )}
        </fieldset>

        {error && (
          <p role="alert" className="rounded-[var(--radius-brand-sm)] bg-brand-danger/10 px-3 py-2 text-sm text-brand-danger">
            {error}
          </p>
        )}
        <Button type="button" size="lg" onClick={submit} disabled={submitting || lines.length === 0}>
          {submitting && <Loader2 className="animate-spin" aria-hidden="true" />}
          Cobrar {formatMoney(total)}
        </Button>
      </aside>
    </div>
  );
}

function ClientSearch({
  onPick,
  customerName,
  setCustomerName,
}: {
  onPick: (client: ClientPick) => void;
  customerName: string;
  setCustomerName: (value: string) => void;
}) {
  const [q, setQ] = React.useState("");
  const [results, setResults] = React.useState<{ id: string; full_name: string; phone: string; stamps: number }[]>([]);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        setResults(await searchClientsForSale(q));
      } finally {
        setLoading(false);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [q]);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-muted" aria-hidden="true" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar cliente por nombre o celular" className="pl-9" aria-label="Buscar cliente" />
        {loading && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-brand-muted" aria-hidden="true" />}
      </div>
      {results.length > 0 && (
        <ul className="flex flex-col divide-y divide-brand-border rounded-[var(--radius-brand-sm)] border border-brand-border">
          {results.map((r) => (
            <li key={r.id}>
              <button type="button" className="flex w-full justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-black/5" onClick={() => onPick({ id: r.id, name: r.full_name, stamps: r.stamps })}>
                <span className="font-medium text-brand-ink">{r.full_name}</span>
                <span className="text-brand-muted">{r.phone.replace("+549", "")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <label className="flex flex-col gap-1.5 text-sm text-brand-ink">
        O solo el nombre (cliente de paso, opcional)
        <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} maxLength={120} />
      </label>
    </div>
  );
}
