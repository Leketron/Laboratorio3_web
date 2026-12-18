async function registrarBusqueda({ q, actor, idioma, region }) {
  const sbUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  const sbKey =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!sbUrl || !sbKey) return;
  if (!q && !actor && !idioma && !region) return;

  try {
    await fetch(`${sbUrl}/rest/v1/busquedas`, {
      method: "POST",
      headers: {
        apikey: sbKey,
        Authorization: `Bearer ${sbKey}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify({
        termino: q || null,
        actor: actor || null,
        idioma: idioma || null,
        region: region || null,
        clicks: 0
      })
    });
  } catch (_) {}
}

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
          await registrarBusqueda({ q, actor, idioma, region });
          res.setHeader("Cache-Control", "no-store");
          return res.status(200).json({ results: [], actor_resuelto: null });
        }
      }
    }

    if (!q && !idioma && !region && !actorId) {
      const popUrl =
        `https://api.themoviedb.org/3/movie/popular?api_key=${encodeURIComponent(apiKey)}` +
        `&language=es-ES${region ? `&region=${encodeURIComponent(region)}` : ""}`;
      const popResp = await fetch(popUrl);
      const popDatos = await popResp.json();
      return res.status(popResp.ok ? 200 : 502).json(popDatos);
    }

    if (q) {
      const searchUrl =
        `https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(apiKey)}` +
        `&language=es-ES&query=${encodeURIComponent(q)}` +
        `${region ? `&region=${encodeURIComponent(region)}` : ""}`;
      const respuesta = await fetch(searchUrl);
      const datos = await respuesta.json();
      let results = Array.isArray(datos.results) ? datos.results : [];

      if (idioma && results.length > 0) {
        const chequeadosIdioma = await Promise.all(
          results.slice(0, 16).map(async m => {
            if (String(m.original_language || "").toLowerCase() === idioma) return m;
            try {
              const detUrl =
                `https://api.themoviedb.org/3/movie/${encodeURIComponent(m.id)}` +
                `?api_key=${encodeURIComponent(apiKey)}&language=es-ES&append_to_response=translations,videos`;
              const dResp = await fetch(detUrl);
              if (!dResp.ok) return null;
              const dJson = await dResp.json();
              const trads = Array.isArray(dJson.translations?.translations) ? dJson.translations.translations : [];
              const tieneTrad = trads.some(t => String(t.iso_639_1 || "").toLowerCase() === idioma);
              const videos = Array.isArray(dJson.videos?.results) ? dJson.videos.results : [];
              const tieneVideo = videos.some(v => String(v.iso_639_1 || "").toLowerCase() === idioma);
              const tieneSinopsisLocal = idioma === "es" && Boolean(String(dJson.overview || "").trim());
              return (tieneTrad || tieneVideo || tieneSinopsisLocal) ? m : null;
            } catch (e) {
              return null;
            }
          })
        );
        results = chequeadosIdioma.filter(Boolean);
      }

      if (actorId && results.length > 0) {
        const chequeadosActor = await Promise.all(
          results.slice(0, 15).map(async m => {
            try {
              const cResp = await fetch(
                `https://api.themoviedb.org/3/movie/${encodeURIComponent(m.id)}/credits?api_key=${encodeURIComponent(apiKey)}&language=es-ES`
              );
              if (!cResp.ok) return null;
              const cData = await cResp.json();
              return (cData.cast || []).some(a => String(a.id) === actorId) ? m : null;
            } catch (e) {
              return null;
            }
          })
        );
        results = chequeadosActor.filter(Boolean);
      }

      await registrarBusqueda({ q, actor: actorNombre || actor, idioma, region });

      return res.status(respuesta.ok ? 200 : 502).json({
        ...datos,
        results,
        actor_resuelto: actorId ? { id: Number(actorId), nombre: actorNombre || actor } : null
      });
    }

    const discoverUrl =
      `https://api.themoviedb.org/3/discover/movie?api_key=${encodeURIComponent(apiKey)}` +
      `&language=es-ES&sort_by=popularity.desc` +
      `${actorId ? `&with_cast=${encodeURIComponent(actorId)}` : ""}` +
      `${idioma ? `&with_original_language=${encodeURIComponent(idioma)}` : ""}` +
      `${region ? `&region=${encodeURIComponent(region)}&watch_region=${encodeURIComponent(region)}` : ""}`;

    const respuesta = await fetch(discoverUrl);
    const datos = await respuesta.json();

    await registrarBusqueda({ q, actor: actorNombre || actor, idioma, region });

    return res.status(respuesta.ok ? 200 : 502).json({
      ...datos,
      results: Array.isArray(datos.results) ? datos.results : [],
      actor_resuelto: actorId ? { id: Number(actorId), nombre: actorNombre || actor } : null
    });
  } catch (err) {
    return res.status(500).json({ error: "Error interno al buscar películas" });
  }
};