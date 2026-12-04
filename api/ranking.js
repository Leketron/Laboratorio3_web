const SB = `${process.env.SUPABASE_URL}/rest/v1`;
const headers = { apikey: process.env.SUPABASE_SECRET_KEY };

module.exports = async (req, res) => {
  const r = await fetch(
    `${SB}/ranking_peliculas?order=promedio.desc,cantidad.desc&limit=12`,
    { headers }
  );
  const filas = await r.json();
  if (!Array.isArray(filas)) return res.status(500).json({ error: "Error en la base de datos" });

  const peliculas = await Promise.all(filas.map(async f => {
    const t = await fetch(
      `https://api.themoviedb.org/3/movie/${f.pelicula_id}?api_key=${process.env.TMDB_API_KEY}&language=es-ES`
    );
    const p = await t.json();
    return {
      id: f.pelicula_id,
      title: p.title,
      poster_path: p.poster_path,
      release_date: p.release_date,
      promedio: f.promedio,
      cantidad: f.cantidad,
    };
  }));

  res.status(200).json(peliculas.filter(p => p.title));
};