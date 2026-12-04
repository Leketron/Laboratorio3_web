const BASE = `${process.env.SUPABASE_URL}/rest/v1/favoritos`;
const headers = {
  apikey: process.env.SUPABASE_SECRET_KEY,
  "Content-Type": "application/json",
};
const UUID = /^[0-9a-f-]{36}$/i;

module.exports = async (req, res) => {
  const usuario = req.method === "POST" ? (req.body || {}).usuario : req.query.usuario;
  if (!UUID.test(usuario || "")) return res.status(400).json({ error: "usuario inválido" });

  if (req.method === "GET") {
    const r = await fetch(
      `${BASE}?usuario=eq.${usuario}&order=creado.desc&select=pelicula_id,titulo,poster_path`,
      { headers }
    );
    return res.status(200).json(await r.json());
  }

  if (req.method === "POST") {
    const { pelicula_id, titulo, poster_path } = req.body;
    const pid = Number(pelicula_id);
    if (!Number.isInteger(pid) || typeof titulo !== "string" || !titulo || titulo.length > 200) {
      return res.status(400).json({ error: "Datos inválidos" });
    }
    const poster = typeof poster_path === "string" && /^\/[\w.-]+$/.test(poster_path) ? poster_path : null;
    const r = await fetch(`${BASE}?on_conflict=usuario,pelicula_id`, {
      method: "POST",
      headers: { ...headers, Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify({ usuario, pelicula_id: pid, titulo, poster_path: poster }),
    });
    return r.ok ? res.status(201).json({ ok: true }) : res.status(500).json({ error: "No se pudo guardar" });
  }

  if (req.method === "DELETE") {
    const id = req.query.id;
    if (!/^\d+$/.test(id || "")) return res.status(400).json({ error: "id inválido" });
    const r = await fetch(`${BASE}?usuario=eq.${usuario}&pelicula_id=eq.${id}`, { method: "DELETE", headers });
    return r.ok ? res.status(200).json({ ok: true }) : res.status(500).json({ error: "No se pudo borrar" });
  }

  res.status(405).json({ error: "Método no permitido" });
};