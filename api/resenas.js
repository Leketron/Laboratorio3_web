const BASE = `${process.env.SUPABASE_URL}/rest/v1/resenas`;
const headers = {
  apikey: process.env.SUPABASE_SECRET_KEY,
  "Content-Type": "application/json",
};
const UUID = /^[0-9a-f-]{36}$/i;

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
      const { pelicula_id, autor, puntaje, comentario, usuario } = req.body || {};
      const pid = Number(pelicula_id);
      const pun = Number(puntaje);
      if (
        !Number.isInteger(pid) || !Number.isInteger(pun) || pun < 1 || pun > 5 ||
        typeof autor !== "string" || !autor.trim() || autor.length > 50 ||
        typeof comentario !== "string" || !comentario.trim() || comentario.length > 1000
      ) {
        return res.status(400).json({ error: "Datos inválidos" });
      }
      const r = await fetch(BASE, {
        method: "POST",
        headers: { ...headers, Prefer: "return=minimal" },
        body: JSON.stringify({
          pelicula_id: pid,
          autor: autor.trim(),
          puntaje: pun,
          comentario: comentario.trim(),
          usuario: UUID.test(usuario || "") ? usuario : null,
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