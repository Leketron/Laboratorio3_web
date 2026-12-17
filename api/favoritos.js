const { usuarioDesdeToken } = require("./_auth");

const BASE = `${process.env.SUPABASE_URL}/rest/v1/favoritos`;
const headers = {
  apikey: process.env.SUPABASE_SECRET_KEY,
  "Content-Type": "application/json",
};

module.exports = async (req, res) => {
  try {
    const u = await usuarioDesdeToken(req);
    if (!u) return res.status(401).json({ error: "Tenés que iniciar sesión" });

    if (req.method === "GET") {
      const r = await fetch(
        `${BASE}?user_id=eq.${u.id}&order=creado.desc&select=pelicula_id,titulo,poster_path`,
        { headers }
      );
      return res.status(200).json(await r.json());
    }

    if (req.method === "POST") {
      const { pelicula_id, titulo, poster_path } = req.body || {};
      const pid = Number(pelicula_id);
      if (!Number.isInteger(pid) || typeof titulo !== "string" || !titulo || titulo.length > 200) {
        return res.status(400).json({ error: "Datos inválidos" });
      }
      const poster = typeof poster_path === "string" && /^\/[\w.-]+$/.test(poster_path) ? poster_path : null;
      const r = await fetch(`${BASE}?on_conflict=user_id,pelicula_id`, {
        method: "POST",
        headers: { ...headers, Prefer: "resolution=ignore-duplicates,return=minimal" },
        body: JSON.stringify({ user_id: u.id, pelicula_id: pid, titulo, poster_path: poster }),
      });
      return r.ok ? res.status(201).json({ ok: true }) : res.status(500).json({ error: "No se pudo guardar" });
    }

    if (req.method === "DELETE") {
      const id = req.query.id;
      if (!/^\d+$/.test(id || "")) return res.status(400).json({ error: "id inválido" });
      const r = await fetch(`${BASE}?user_id=eq.${u.id}&pelicula_id=eq.${id}`, { method: "DELETE", headers });
      return r.ok ? res.status(200).json({ ok: true }) : res.status(500).json({ error: "No se pudo borrar" });
    }

    res.status(405).json({ error: "Método no permitido" });
  } catch (e) {
    res.status(500).json({ error: "Error interno" });
  }
};