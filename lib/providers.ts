/**
 * Quién atiende clientes: los barberos y, si activó "Yo también atiendo",
 * el dueño. Filtro para PostgREST: .or(PROVIDER_FILTER).
 */
export const PROVIDER_FILTER = "role.eq.barbero,and(role.eq.owner,attends.eq.true)";
