const TMDB = "https://api.themoviedb.org/3";

// Fecha en formato AAAA-MM-DD, con hora de Argentina
function fechaAR(dias = 0) {
  const d = new Date(Date.now() + dias * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Cordoba" }).format(d);
}

module.exports = async (req, res) => {
  try {
    const { tipo, genero } = req.query;
    const key = process.env.TMDB_API_KEY;
    let url;

    if (tipo === "estrenos") {
      url = `${TMDB}/discover/movie?api_key=${key}&language=es-ES&sort_by=popularity.desc&with_release_type=2%7C3&primary_release_date.gte=${fechaAR(0)}&primary_release_date.lte=${fechaAR(180)}`;
    } else if (tipo === "generos") {
      url = `${TMDB}/genre/movie/list?api_key=${key}&language=es-ES`;
    } else if (tipo === "genero" && /^\d+$/.test(genero || "")) {
      url = `${TMDB}/discover/movie?api_key=${key}&language=es-ES&with_genres=${genero}&sort_by=popularity.desc&vote_count.gte=100`;
    } else {
      return res.status(400).json({ error: "Parámetros inválidos" });
    }

    const r = await fetch(url);
    res.status(200).json(await r.json());
  } catch (e) {
    res.status(500).json({ error: "Error interno" });
  }
};