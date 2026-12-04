const BASE = `${process.env.SUPABASE_URL}/rest/v1/resenas`;
const headers = { apikey: process.env.SUPABASE_SECRET_KEY };
const UUID = /^[0-9a-f-]{36}$/i;

module.exports = async (req, res) => {
  try {
    const usuario = req.query.usuario;
    if (!UUID.test(usuario || "")) return res.status(400).json({ error: "usuario inválido" });

    const r = await fetch(
      `${BASE}?usuario=eq.${usuario}&order=creado.desc&limit=30&select=pelicula_id,autor,puntaje,comentario,creado`,
      { headers }
    );
    const filas = await r.json();
    if (!Array.isArray(filas)) return res.status(500).json({ error: "Error en la base de datos" });

    const resultado = await Promise.all(filas.map(async f => {
      const t = await fetch(
        `https://api.themoviedb.org/3/movie/${f.pelicula_id}?api_key=${process.env.TMDB_API_KEY}&language=es-ES`
      );
      const p = await t.json();
      return { ...f, titulo: p.title || "Película", poster_path: p.poster_path || null };
    }));

    res.status(200).json(resultado);
  } catch (e) {
    res.status(500).json({ error: "Error interno" });
  }
};