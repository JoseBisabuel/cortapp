import { redirect } from "next/navigation";

// La dirección principal es el inicio de sesión. Cada barbería tiene su
// página pública en /<enlace> (por ejemplo /stilo24k) y su tienda en
// /<enlace>/tienda.
export default function HomePage() {
  redirect("/login");
}
