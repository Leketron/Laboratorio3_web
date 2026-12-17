// Verifica el token de sesión que manda el navegador y devuelve el usuario (o null)
async function usuarioDesdeToken(req) {
  const cab = req.headers.authorization || "";
  const token = cab.startsWith("Bearer ") ? cab.slice(7) : "";
  if (!token) return null;

  const r = await fetch(`${process.env.SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: process.env.SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!r.ok) return null;

  const u = await r.json();
  if (!u || !u.id) return null;
  const nombre = (u.user_metadata && u.user_metadata.nombre) || (u.email || "usuario").split("@")[0];
  return { id: u.id, email: u.email, nombre };
}

module.exports = { usuarioDesdeToken };