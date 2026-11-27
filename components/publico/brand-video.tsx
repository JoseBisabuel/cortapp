"use client";

import * as React from "react";

/**
 * Video corto en bucle, sin sonido y con reproducción automática. Si la
 * persona pidió menos movimiento en su celular, queda quieto en la imagen.
 */
export function BrandVideo({ src, poster, label }: { src: string; poster: string; label: string }) {
  const ref = React.useRef<HTMLVideoElement>(null);

  React.useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      video.pause();
      return;
    }
    // Algunos navegadores bloquean el autoplay hasta que el video es visible.
    void video.play().catch(() => {});
  }, []);

  return (
    <video
      ref={ref}
      className="h-full w-full object-cover"
      src={src}
      poster={poster}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      aria-label={label}
      disablePictureInPicture
    />
  );
}
