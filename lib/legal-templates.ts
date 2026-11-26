/**
 * Textos legales por defecto de cada barbería. Son plantillas de referencia;
 * en la Fase 6 el dueño podrá editarlas y se versionarán. Las variables {…}
 * se reemplazan con la configuración real.
 */

export interface LegalContext {
  organizationName: string;
  toleranceMin: number;
  cancelLimitMin: number;
  contact: string;
}

const humanizeMinutes = (min: number) => {
  if (min < 60) return `${min} minutos`;
  const hours = Math.round((min / 60) * 10) / 10;
  return `${hours} ${hours === 1 ? "hora" : "horas"}`;
};

export function defaultRules(ctx: LegalContext): string[] {
  return [
    `Su cita se espera hasta ${ctx.toleranceMin} minutos después de la hora acordada; pasado ese tiempo, la cita puede ser cancelada y el cupo asignado a otra persona.`,
    `Si no puede asistir, cancele con al menos ${humanizeMinutes(ctx.cancelLimitMin)} de anticipación desde el enlace de su cita.`,
    "Las inasistencias repetidas sin cancelar pueden limitar la posibilidad de agendar en línea.",
    "Los precios pueden cambiar sin previo aviso; aplica el precio vigente el día del servicio.",
    "Los beneficios de fidelización son personales e intransferibles.",
  ];
}

export function defaultPrivacy(ctx: LegalContext): { title: string; body: string[] }[] {
  return [
    {
      title: "Responsable del tratamiento",
      body: [`${ctx.organizationName}. Contacto para consultas y reclamos: ${ctx.contact}.`],
    },
    {
      title: "Encargado del tratamiento",
      body: ["NovaStudio, como proveedor de la plataforma CortApp que aloja la información."],
    },
    {
      title: "Marco legal",
      body: [
        "Esta política se rige por la Ley 25.326 de Protección de los Datos Personales de la República Argentina y su decreto reglamentario 1558/2001.",
      ],
    },
    {
      title: "Datos que recogemos",
      body: ["Nombre y número de celular. Si usted lo desea, también fecha de cumpleaños (día y mes) y correo electrónico."],
    },
    {
      title: "Finalidades",
      body: [
        "Gestionar las citas agendadas (agendamiento, confirmación, recordatorios y cancelación) y administrar el programa de fidelización (conteo de asistencias y beneficios).",
        "Sus datos no se usarán para otros fines, no se venderán ni se compartirán con terceros, salvo obligación legal. Serán tratados conforme a la Ley 25.326.",
      ],
    },
    {
      title: "Sus derechos",
      body: [
        "Como titular puede acceder a sus datos, rectificarlos, actualizarlos y solicitar su supresión, y ser informado del uso dado a sus datos. La Agencia de Acceso a la Información Pública (AAIP), en su carácter de órgano de control de la Ley 25.326, tiene la atribución de atender las denuncias y reclamos de los titulares.",
      ],
    },
    {
      title: "Consultas y reclamos",
      body: [
        `Escriba a ${ctx.contact}. Las consultas se responden en un máximo de 10 días hábiles y los reclamos en un máximo de 15 días hábiles, prorrogables según lo que establece la ley.`,
      ],
    },
    {
      title: "Seguridad",
      body: [
        "Aplicamos medidas técnicas y administrativas para proteger su información: acceso restringido por roles, conexión cifrada y registro de las acciones sobre sus datos.",
      ],
    },
  ];
}
