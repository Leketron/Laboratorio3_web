const { usuarioDesdeToken } = require("./_auth");

const BASE = `${process.env.SUPABASE_URL}/rest/v1/resenas`;
const headers = {
  apikey: process.env.SUPABASE_SECRET_KEY,
  "Content-Type": "application/json",
};

module.exports = async (req, res) => {
  try {
    if (req.method === "GET") {
      const id = req.query.id;
      if (!/^\d+$/.test(id || "")) return res.status(400).json({ error: "id inválido" });
      const r = await fetch(
        `${BASE}?pelicula_id=eq.${id}&order=creado.desc&select=autor,puntaje,comentario,creado,es_demo`,
        { headers }
      );
      return res.status(200).json(await r.json());
    }

    if (req.method === "POST") {
      const u = await usuarioDesdeToken(req);
      if (!u) return res.status(401).json({ error: "Tenés que iniciar sesión" });

      const { pelicula_id, puntaje, comentario } = req.body || {};
      const pid = Number(pelicula_id);
      const pun = Number(puntaje);
      if (
        !Number.isInteger(pid) || !Number.isInteger(pun) || pun < 1 || pun > 5 ||
        typeof comentario !== "string" || !comentario.trim() || comentario.length > 1000
      ) {
        return res.status(400).json({ error: "Datos inválidos" });
      }
      const r = await fetch(BASE, {
        method: "POST",
        headers: { ...headers, Prefer: "return=minimal" },
        body: JSON.stringify({
          pelicula_id: pid,
          autor: u.nombre,
          puntaje: pun,
          comentario: comentario.trim(),
          user_id: u.id,
        }),
      });
      if (!r.ok) return res.status(500).json({ error: "No se pudo guardar" });
      return res.status(201).json({ ok: true });
    }

    res.status(405).json({ error: "Método no permitido" });
  } catch (e) {
    res.status(500).json({ error: "Error interno" });
  }
};