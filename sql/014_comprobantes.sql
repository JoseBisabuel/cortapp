-- CortApp · Comprobantes impresos (formato argentino, NO fiscal: letra X,
-- "Documento no válido como factura"). Todos los datos son opcionales: si
-- no se llenan, el comprobante deja el espacio en blanco para completar a mano.
-- Ejecutar después de 013. Se puede ejecutar más de una vez.

-- Datos del emisor (los llena el dueño en "Mi barbería").
alter table organizations add column if not exists legal_name text check (char_length(legal_name) <= 120);
alter table organizations add column if not exists tax_id text check (char_length(tax_id) <= 20);
alter table organizations add column if not exists iibb text check (char_length(iibb) <= 30);
alter table organizations add column if not exists iva_condition text check (char_length(iva_condition) <= 40);
alter table organizations add column if not exists billing_address text check (char_length(billing_address) <= 200);
alter table organizations add column if not exists activity_start date;
alter table organizations add column if not exists point_of_sale int not null default 1
  check (point_of_sale between 1 and 99999);
alter table organizations add column if not exists invoice_footer text check (char_length(invoice_footer) <= 300);

-- Datos del cliente para el comprobante de un pedido (opcionales).
alter table orders add column if not exists customer_doc_type text
  check (customer_doc_type in ('DNI', 'CUIT', 'CUIL'));
alter table orders add column if not exists customer_doc text check (char_length(customer_doc) <= 20);
alter table orders add column if not exists customer_iva_condition text check (char_length(customer_iva_condition) <= 40);
alter table orders add column if not exists customer_address text check (char_length(customer_address) <= 200);
