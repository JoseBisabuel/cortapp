"use client";

import * as React from "react";
import { Printer } from "lucide-react";

import { formatMoney } from "@/lib/dates";
import { NOT_INVOICE_LEGEND } from "@/lib/fiscal-ar";
import { Button } from "@/components/ui/button";

type Width = "58" | "80";

export interface ReceiptData {
  emisor: {
    name: string;
    legalName: string | null;
    taxId: string | null;
    iibb: string | null;
    ivaCondition: string | null;
    address: string | null;
    activityStart: string | null;
    phone: string | null;
    footer: string | null;
  };
  number: string;
  dateLabel: string;
  cancelled: boolean;
  cliente: {
    name: string;
    docType: string | null;
    doc: string | null;
    ivaCondition: string | null;
    address: string | null;
    phone: string | null;
  };
  items: { name: string; quantity: number; unitPrice: number }[];
  total: number;
  /** "Comprobante de venta", "Comprobante de pedido"... */
  docTitle?: string;
  subtotal?: number;
  discount?: number;
  payments?: { label: string; amount: number }[];
}

const WIDTH_KEY = "cortapp.ticketWidth";

/**
 * Comprobante para impresora térmica (58 u 80 mm), mismo método que Stockia:
 * al imprimir solo se ve el ticket y la página mide el ancho del papel.
 * Los datos vacíos salen como una línea para completar a mano.
 */
export function ThermalReceipt({ data }: { data: ReceiptData }) {
  const [width, setWidth] = React.useState<Width>("58");

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(WIDTH_KEY);
      if (saved === "58" || saved === "80") setWidth(saved);
    } catch {
      /* se usa 58 mm */
    }
  }, []);

  function choose(next: Width) {
    setWidth(next);
    try {
      localStorage.setItem(WIDTH_KEY, next);
    } catch {
      /* no pasa nada */
    }
  }

  // Ancho útil real de la cabeza térmica: 58 mm de papel = 48 mm útiles;
  // 80 mm de papel = 72 mm útiles. Más que eso se corta a la derecha.
  const printable = width === "58" ? 47 : 72;
  const { emisor, cliente } = data;

  return (
    <div>
      <style>{`
        @page { size: ${width}mm auto; margin: 0; }
        @media print {
          html, body { margin: 0 !important; padding: 0 !important; width: ${width}mm; background: #fff !important; }
          body * { visibility: hidden; }
          .ticket-print, .ticket-print * { visibility: visible; }
          .ticket-print {
            position: absolute; top: 0; left: ${width === "58" ? "5mm" : "0"}; margin: 0 !important;
            width: ${printable}mm !important; box-sizing: border-box;
            padding: ${width === "58" ? "1mm" : "2mm"} !important;
            border: none !important; overflow-wrap: anywhere; word-break: break-word;
            font-size: ${width === "58" ? "11px" : "12px"};
            font-weight: 600; color: #000 !important; background: #fff;
            -webkit-print-color-adjust: exact; print-color-adjust: exact;
          }
          .ticket-print * { color: #000 !important; border-color: #000 !important; }
          .no-print { display: none !important; }
        }
      `}</style>

      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-[var(--radius-brand-sm)] border border-brand-border p-1 text-xs" role="group" aria-label="Ancho del papel">
          {(["58", "80"] as Width[]).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => choose(w)}
              aria-pressed={width === w}
              className={`rounded-[var(--radius-brand-sm)] px-3 py-1 transition-colors ${
                width === w ? "bg-brand text-[var(--on-brand,var(--color-dark))]" : "text-brand-muted"
              }`}
            >
              {w} mm
            </button>
          ))}
        </div>
        <Button onClick={() => window.print()}>
          <Printer aria-hidden="true" />
          Imprimir
        </Button>
      </div>

      <div
        className="ticket-print mx-auto flex flex-col gap-2 border border-dashed border-brand-border bg-white p-3 font-mono leading-snug text-black"
        style={{ width: `${printable}mm`, fontSize: width === "58" ? "11px" : "12px" }}
      >
        {/* Emisor */}
        <div className="flex flex-col items-center text-center">
          <p className="text-[1.15em] font-bold">{emisor.name}</p>
        </div>
        <div className="flex flex-col">
          <Line label="Razón social" value={emisor.legalName} />
          <Line label="CUIT" value={emisor.taxId} />
          <Line label="Ing. Brutos" value={emisor.iibb} />
          <Line label="Cond. IVA" value={emisor.ivaCondition} />
          <Line label="Domicilio" value={emisor.address} />
          <Line label="Inicio act." value={emisor.activityStart} />
          {emisor.phone && <Line label="Tel." value={emisor.phone} />}
        </div>

        {/* Tipo y número */}
        <div className="flex flex-col items-center border-t border-dashed border-black pt-2 text-center">
          <span className="flex h-8 w-8 items-center justify-center border-2 border-black text-lg font-bold">X</span>
          <p className="mt-1 font-bold">{NOT_INVOICE_LEGEND}</p>
          {data.docTitle && <p className="font-bold">{data.docTitle}</p>}
          <p>Comprobante N.º {data.number}</p>
          <p>Fecha: {data.dateLabel}</p>
          {data.cancelled && <p className="font-bold">*** ANULADO ***</p>}
        </div>

        {/* Cliente */}
        <div className="flex flex-col border-t border-dashed border-black pt-2">
          <Line label="Cliente" value={cliente.name} />
          <Line label={cliente.docType ?? "DNI/CUIT"} value={cliente.doc} />
          <Line label="Cond. IVA" value={cliente.ivaCondition} />
          <Line label="Domicilio" value={cliente.address} />
          {cliente.phone && <Line label="Tel." value={cliente.phone} />}
        </div>

        {/* Detalle */}
        <div className="flex flex-col gap-1.5 border-t border-dashed border-black pt-2">
          {data.items.map((item, index) => (
            <div key={index} className="flex flex-col">
              <span>{item.name}</span>
              <div className="flex justify-between gap-2">
                <span>
                  {item.quantity} x {formatMoney(item.unitPrice)}
                </span>
                <span>{formatMoney(item.unitPrice * item.quantity)}</span>
              </div>
            </div>
          ))}
        </div>

        {data.discount ? (
          <div className="flex flex-col border-t border-dashed border-black pt-2">
            <div className="flex justify-between gap-2">
              <span>Subtotal</span>
              <span>{formatMoney(data.subtotal ?? data.total + data.discount)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Descuento</span>
              <span>-{formatMoney(data.discount)}</span>
            </div>
          </div>
        ) : null}

        <div className="flex justify-between border-t border-dashed border-black pt-2 text-[1.1em] font-bold">
          <span>TOTAL</span>
          <span>{formatMoney(data.total)}</span>
        </div>
        {data.payments && data.payments.length > 0 && (
          <div className="flex flex-col">
            {data.payments.map((p, i) => (
              <div key={i} className="flex justify-between gap-2">
                <span>Pago: {p.label}</span>
                <span>{formatMoney(p.amount)}</span>
              </div>
            ))}
          </div>
        )}

        {emisor.footer && <p className="border-t border-dashed border-black pt-2 text-center">{emisor.footer}</p>}
        <p className="border-t border-dashed border-black pt-2 text-center font-bold">{NOT_INVOICE_LEGEND}</p>
      </div>
    </div>
  );
}

/** "Etiqueta: valor", o la etiqueta con una línea para completar a mano. */
function Line({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex items-end gap-1">
      <span className="shrink-0">{label}:</span>
      {value ? (
        <span className="min-w-0">{value}</span>
      ) : (
        <span aria-label="sin completar" className="mb-[3px] min-w-6 flex-1 border-b border-black" />
      )}
    </div>
  );
}
