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

    // Sin texto ni filtros -> populares
    if (!q && !idioma && !region && !actorId) {
      const popUrl =
        `https://api.themoviedb.org/3/movie/popular?api_key=${encodeURIComponent(apiKey)}` +
        `&language=es-ES${region ? `&region=${encodeURIComponent(region)}` : ""}`;
      const popResp = await fetch(popUrl);
      const popDatos = await popResp.json();
      return res.status(popResp.ok ? 200 : 502).json(popDatos);
    }

    // Si hay texto de búsqueda (q), usamos /search/movie para no perder la película buscada
    if (q) {
      const searchUrl =
        `https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(apiKey)}` +
        `&language=es-ES&query=${encodeURIComponent(q)}` +
        `${region ? `&region=${encodeURIComponent(region)}` : ""}`;
      const respuesta = await fetch(searchUrl);
      const datos = await respuesta.json();
      let results = Array.isArray(datos.results) ? datos.results : [];

      if (idioma) {
        results = results.filter(m => String(m.original_language || "").toLowerCase() === idioma);
      }

      if (actorId && results.length > 0) {
        const chequeados = await Promise.all(
          results.slice(0, 15).map(async m => {
            try {
              const cResp = await fetch(
                `https://api.themoviedb.org/3/movie/${encodeURIComponent(m.id)}/credits?api_key=${encodeURIComponent(apiKey)}&language=es-ES`
              );
              if (!cResp.ok) return null;
              const cData = await cResp.json();
              const estaElActor = (cData.cast || []).some(a => String(a.id) === actorId);
              return estaElActor ? m : null;
            } catch (e) {
              return null;
            }
          })
        );
        results = chequeados.filter(Boolean);
      }

      return res.status(respuesta.ok ? 200 : 502).json({
        ...datos,
        results,
        actor_resuelto: actorId ? { id: Number(actorId), nombre: actorNombre || actor } : null
      });
    }

    // Sin texto q, solo filtros de catálogo -> /discover/movie
    const discoverUrl =
      `https://api.themoviedb.org/3/discover/movie?api_key=${encodeURIComponent(apiKey)}` +
      `&language=es-ES&sort_by=popularity.desc` +
      `${actorId ? `&with_cast=${encodeURIComponent(actorId)}` : ""}` +
      `${idioma ? `&with_original_language=${encodeURIComponent(idioma)}` : ""}` +
      `${region ? `&region=${encodeURIComponent(region)}&watch_region=${encodeURIComponent(region)}` : ""}`;

    const respuesta = await fetch(discoverUrl);
    const datos = await respuesta.json();

    return res.status(respuesta.ok ? 200 : 502).json({
      ...datos,
      results: Array.isArray(datos.results) ? datos.results : [],
      actor_resuelto: actorId ? { id: Number(actorId), nombre: actorNombre || actor } : null
    });
  } catch (err) {
    return res.status(500).json({ error: "Error interno al buscar películas" });
  }
};