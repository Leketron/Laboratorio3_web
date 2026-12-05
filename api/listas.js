const TMDB = "https://api.themoviedb.org/3";

// Fecha AAAA-MM-DD con hora de Argentina
function fechaAR(dias = 0) {
  const d = new Date(Date.now() + dias * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Cordoba" }).format(d);
}

// Películas estrenadas el mismo día y mes en distintos años
async function peliculasDeHoy(key) {
  const hoy = fechaAR(0);
  const anioActual = Number(hoy.slice(0, 4));
  const [, mes, dia] = hoy.split("-");

  const anios = [];
  for (let a = 1990; a <= anioActual; a++) anios.push(a);

  const porAnio = await Promise.all(anios.map(async a => {
    const f = `${a}-${mes}-${dia}`;
    try {
      const r = await fetch(
        `${TMDB}/discover/movie?api_key=${key}&language=es-ES&sort_by=vote_count.desc&primary_release_date.gte=${f}&primary_release_date.lte=${f}`
      );
      const d = await r.json();
      return (d.results || [])[0] || null;
    } catch (e) {
      return null;
    }
  }));

  return porAnio
    .filter(p => p && p.vote_count >= 100)
    .sort((x, y) => y.vote_count - x.vote_count)
    .slice(0, 12);
}

module.exports = async (req, res) => {
  try {
    const { tipo, genero } = req.query;
    const key = process.env.TMDB_API_KEY;
    let url;

    if (tipo === "hoy") {
      const [, mes, dia] = fechaAR(0).split("-");
      const results = await peliculasDeHoy(key);
      res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
      return res.status(200).json({ dia: Number(dia), mes: Number(mes), results });
    }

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