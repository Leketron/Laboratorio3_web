module.exports = async (req, res) => {
  try {
    const apiKey = process.env.TMDB_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "Falta configurar TMDB_API_KEY" });
    }

    const q = String(req.query.q || "").trim().slice(0, 120);
    const idioma = String(req.query.idioma || "").trim().toLowerCase().replace(/[^a-z-]/g, "").slice(0, 10);
    const region = String(req.query.region || "").trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
    const actor = String(req.query.actor || "").trim().slice(0, 100);
    let actorId = String(req.query.actor_id || "").trim();

    if (!/^\d+$/.test(actorId)) {
      actorId = "";
    }

    // Si se pasó nombre de actor sin ID, buscamos el primero coincidente en TMDB
    let actorNombre = "";
    if (!actorId && actor) {
      const personUrl =
        `https://api.themoviedb.org/3/search/person?api_key=${encodeURIComponent(apiKey)}` +
        `&language=es-ES&query=${encodeURIComponent(actor)}`;
      const personResp = await fetch(personUrl);
      if (personResp.ok) {
        const personData = await personResp.json();
        const primeraPersona = (personData.results || [])[0];
        if (primeraPersona) {
          actorId = String(primeraPersona.id);
          actorNombre = primeraPersona.name || actor;
        } else {
          return res.status(200).json({ results: [], actor_resuelto: null });
        }
      }
    }

    // Sin texto ni filtros, pedimos populares para no devolver vacío
    if (!q && !idioma && !region && !actorId) {
      const popUrl =
        `https://api.themoviedb.org/3/movie/popular?api_key=${encodeURIComponent(apiKey)}` +
        `&language=es-ES${region ? `&region=${encodeURIComponent(region)}` : ""}`;
      const popResp = await fetch(popUrl);
      const popDatos = await popResp.json();
      return res.status(popResp.ok ? 200 : 502).json(popDatos);
    }

    let url = "";
    if (q && !actorId && !idioma && !region) {
      url =
        `https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(apiKey)}` +
        `&language=es-ES&query=${encodeURIComponent(q)}`;
    } else if (q) {
      // Búsqueda por texto combinada con filtros opcionales
      url =
        `https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(apiKey)}` +
        `&language=es-ES&query=${encodeURIComponent(q)}` +
        `${region ? `&region=${encodeURIComponent(region)}` : ""}`;
    } else {
      // Filtros de catálogo vía /discover/movie
      url =
        `https://api.themoviedb.org/3/discover/movie?api_key=${encodeURIComponent(apiKey)}` +
        `&language=es-ES&sort_by=popularity.desc` +
        `${actorId ? `&with_cast=${encodeURIComponent(actorId)}` : ""}` +
        `${idioma ? `&with_original_language=${encodeURIComponent(idioma)}` : ""}` +
        `${region ? `&region=${encodeURIComponent(region)}&watch_region=${encodeURIComponent(region)}` : ""}`;
    }

    const respuesta = await fetch(url);
    const datos = await respuesta.json();

    let results = Array.isArray(datos.results) ? datos.results : [];

    // Si había texto q junto con filtros, aplicamos filtro en memoria para que respete todo
    if (q && (actorId || idioma)) {
      const qLower = q.toLowerCase();
      results = results.filter(m =>
        String(m.title || "").toLowerCase().includes(qLower) ||
        String(m.original_title || "").toLowerCase().includes(qLower)
      );
      if (idioma) {
        results = results.filter(m => String(m.original_language || "").toLowerCase() === idioma);
      }
    }

    return res.status(respuesta.ok ? 200 : 502).json({
      ...datos,
      results,
      actor_resuelto: actorId ? { id: Number(actorId), nombre: actorNombre || actor } : null
    });
  } catch (err) {
    return res.status(500).json({ error: "Error interno al buscar películas" });
  }
};