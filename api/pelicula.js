module.exports = async (req, res) => {
  try {
    const apiKey = process.env.TMDB_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "Falta configurar TMDB_API_KEY" });
    }

    const id = String(req.query.id || "").trim();
    if (!id || !/^\d+$/.test(id)) {
      return res.status(400).json({ error: "id inválido" });
    }

    const append = "videos,reviews,credits,release_dates,watch/providers";
    const url =
      `https://api.themoviedb.org/3/movie/${encodeURIComponent(id)}` +
      `?api_key=${encodeURIComponent(apiKey)}` +
      `&language=es-ES&append_to_response=${encodeURIComponent(append)}` +
      `&include_video_language=es,en`;

    let respuesta = await fetch(url);
    let datos = await respuesta.json();

    if (!respuesta.ok) {
      const fallbackUrl =
        `https://api.themoviedb.org/3/movie/${encodeURIComponent(id)}` +
        `?api_key=${encodeURIComponent(apiKey)}&language=es-ES`;
      respuesta = await fetch(fallbackUrl);
      datos = await respuesta.json();
    }

    return res.status(respuesta.ok ? 200 : 502).json(datos);
  } catch (err) {
    return res.status(500).json({ error: "Error interno al consultar la película" });
  }
};