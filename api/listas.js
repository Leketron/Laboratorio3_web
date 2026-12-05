const TMDB = "https://api.themoviedb.org/3";

module.exports = async (req, res) => {
  try {
    const { tipo, genero } = req.query;
    const key = process.env.TMDB_API_KEY;
    let url;

    if (tipo === "estrenos") {
      url = `${TMDB}/movie/upcoming?api_key=${key}&language=es-ES&region=AR&page=1`;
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