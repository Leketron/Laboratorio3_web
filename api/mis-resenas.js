const { usuarioDesdeToken } = require("./_auth");

const BASE = `${process.env.SUPABASE_URL}/rest/v1/resenas`;
const headers = { apikey: process.env.SUPABASE_SECRET_KEY };

module.exports = async (req, res) => {
  try {
    const u = await usuarioDesdeToken(req);
    if (!u) return res.status(401).json({ error: "Tenés que iniciar sesión" });

    const r = await fetch(
      `${BASE}?user_id=eq.${u.id}&order=creado.desc&limit=30&select=pelicula_id,autor,puntaje,comentario,creado`,
      { headers }
    );
    const filas = await r.json();
    if (!Array.isArray(filas)) return res.status(500).json({ error: "Error en la base de datos" });

    const resultado = await Promise.all(filas.map(async f => {
      try {
        const t = await fetch(
          `https://api.themoviedb.org/3/movie/${f.pelicula_id}?api_key=${process.env.TMDB_API_KEY}&language=es-ES`
        );
        const p = await t.json();
        return { ...f, titulo: p.title || "Película", poster_path: p.poster_path || null };
      } catch (e) {
        return { ...f, titulo: "Película", poster_path: null };
      }
    }));

    res.status(200).json(resultado);
  } catch (e) {
    res.status(500).json({ error: "Error interno" });
  }
};