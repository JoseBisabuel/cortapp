-- CortApp · Catálogo de módulos vendibles. La agenda es el núcleo y va
-- siempre incluida; el resto se activa por barbería desde /superadmin.
-- El "key" lo usa el código (lib/modules.ts): no lo cambies sin actualizarlo.
-- No existe módulo de WhatsApp automático: CortApp usa enlaces wa.me gratuitos.

insert into modules (key, name, description, price) values
  ('agenda', 'Agenda y citas', 'Agenda en línea, perfil público y citas (incluido en todos los planes).', 0),
  ('fidelizacion', 'Fidelización', 'Tarjeta de sellos y beneficios por asistencia.', 0),
  ('noticias', 'Noticias y avisos', 'Avisos, promociones y el botón "Cerrar hoy".', 0),
  ('galeria', 'Galería', 'Fotos del local, trabajos y herramientas.', 0),
  ('inventario_ventas', 'Inventario y ventas', 'Productos, inventario, ventas y cierre de caja.', 0),
  ('gastos_informes', 'Gastos e informes', 'Gastos, comisiones, reportes y exportación a Excel.', 0)
on conflict (key) do update set
  name = excluded.name,
  description = excluded.description;
