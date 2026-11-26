/**
 * Formato simple de los textos legales editables (sin HTML, para que nadie
 * pueda inyectar código): una línea por regla, y en la política "## " marca
 * un título. Pura: se puede probar.
 */

export type LegalBlock = { type: "heading"; text: string } | { type: "paragraph"; text: string };

/** Reglas: cada línea con texto es una regla (se quitan viñetas y números). */
export function parseRules(content: string): string[] {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^([-*•]|\d+[.)])\s*/, ""))
    .filter(Boolean);
}

/** Política: "## Título" y párrafos. */
export function parsePolicy(content: string): LegalBlock[] {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) =>
      line.startsWith("## ") || line.startsWith("# ")
        ? { type: "heading" as const, text: line.replace(/^#+\s*/, "") }
        : { type: "paragraph" as const, text: line }
    );
}

export function rulesToText(rules: string[]): string {
  return rules.join("\n");
}

export function policyToText(sections: { title: string; body: string[] }[]): string {
  return sections.map((s) => [`## ${s.title}`, ...s.body].join("\n")).join("\n\n");
}
