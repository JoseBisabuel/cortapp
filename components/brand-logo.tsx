import Image from "next/image";

/**
 * Logo de CortApp. Para reemplazarlo basta cambiar los archivos de
 * public/brand/ (logo-icon.svg y logo-full.svg) conservando el nombre.
 */
export function BrandLogo({
  size = 40,
  withName = false,
  className = "",
}: {
  size?: number;
  withName?: boolean;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <Image src="/brand/logo-icon.svg" alt="" width={size} height={size} priority />
      {withName && <span className="text-lg font-semibold tracking-wide">CortApp</span>}
      {!withName && <span className="sr-only">CortApp</span>}
    </span>
  );
}
