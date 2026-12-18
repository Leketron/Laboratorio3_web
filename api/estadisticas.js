async function fetchTabla(baseUrl, headers, tabla, colsPreferidas, colsFallback) {
  try {
    const r1 = await fetch(`${baseUrl}/rest/v1/${tabla}?select=${colsPreferidas}&limit=500`, { headers });
    if (r1.ok) return await r1.json();
  } catch (_) {}

  try {
    const r2 = await fetch(`${baseUrl}/rest/v1/${tabla}?select=${colsFallback}&limit=500`, { headers });
    if (r2.ok) return await r2.json();
  } catch (_) {}

  return [];
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Método no permitido" });
  }

  const supabaseUrl =
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const supabaseKey =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const tmdbKey = process.env.TMDB_API_KEY;

  let resenas = [];
  let favoritos = [];
  let busquedas = [];
  let supabaseConectado = false;

  if (supabaseUrl && supabaseKey) {
    supabaseConectado = true;
    const baseUrl = supabaseUrl.replace(/\/+$/, "");
    const headers = {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      "Content-Type": "application/json"
    };

    [resenas, favoritos, busquedas] = await Promise.all([
      fetchTabla(baseUrl, headers, "resenas", "pelicula_id,titulo,puntaje,creado", "pelicula_id,puntaje,creado"),
      fetchTabla(baseUrl, headers, "favoritos", "pelicula_id,titulo,creado", "pelicula_id,creado"),
      fetchTabla(
        baseUrl,
        headers,
        "busquedas",
        "termino,actor,pelicula_id,titulo_pelicula,clicks,creado",
        "termino,actor,clicks,creado"
      )
    ]);
  }

  // 1) Top 5 géneros más populares desde TMDB (40 películas populares)
  let topGeneros = { labels: [], values: [], totalPeliculasAnalizadas: 0 };
  if (tmdbKey) {
    try {
      const [gResp, p1Resp, p2Resp] = await Promise.all([
        fetch(`https://api.themoviedb.org/3/genre/movie/list?api_key=${encodeURIComponent(tmdbKey)}&language=es-AR`),
        fetch(`https://api.themoviedb.org/3/movie/popular?api_key=${encodeURIComponent(tmdbKey)}&language=es-AR&page=1`),
        fetch(`https://api.themoviedb.org/3/movie/popular?api_key=${encodeURIComponent(tmdbKey)}&language=es-AR&page=2`)
      ]);

      if (gResp.ok && p1Resp.ok) {
        const gJson = await gResp.json();
        const p1Json = await p1Resp.json();
        const p2Json = p2Resp.ok ? await p2Resp.json() : { results: [] };

        const pelis = [...(p1Json.results || []), ...(p2Json.results || [])];
        const nombresGen = new Map((gJson.genres || []).map(g => [Number(g.id), g.name]));
        const conteoGen = new Map();

        for (const peli of pelis) {
          for (const gid of (peli.genre_ids || [])) {
            const nombre = nombresGen.get(Number(gid)) || `Género ${gid}`;
            conteoGen.set(nombre, (conteoGen.get(nombre) || 0) + 1);
          }
        }

        const top5 = [...conteoGen.entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, 5);

        topGeneros = {
          labels: top5.map(x => x[0]),
          values: top5.map(x => x[1]),
          totalPeliculasAnalizadas: pelis.length
        };
      }
    } catch (_) {}
  }

  // 2) Películas más guardadas en favoritos
  const mapaFavs = new Map();
  for (const f of (Array.isArray(favoritos) ? favoritos : [])) {
    const etiqueta = (f.titulo && String(f.titulo).trim()) || `Película #${f.pelicula_id}`;
    mapaFavs.set(etiqueta, (mapaFavs.get(etiqueta) || 0) + 1);
  }
  const topFavoritosArr = [...mapaFavs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  // 3) Películas / búsquedas más populares (búsquedas + clicks)
  const mapaBusquedas = new Map();
  let totalClicks = 0;
  for (const b of (Array.isArray(busquedas) ? busquedas : [])) {
    const clicksNum = Number(b.clicks) || 0;
    totalClicks += clicksNum;
    const etiqueta =
      (b.titulo_pelicula && String(b.titulo_pelicula).trim()) ||
      (b.termino && String(b.termino).trim()) ||
      (b.actor && `Actor: ${String(b.actor).trim()}`) ||
      "Búsqueda";
    mapaBusquedas.set(etiqueta, (mapaBusquedas.get(etiqueta) || 0) + 1 + clicksNum);
  }
  const topBusquedasArr = [...mapaBusquedas.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  // 4) Películas más reseñadas
  const mapaResenas = new Map();
  for (const r of (Array.isArray(resenas) ? resenas : [])) {
    const etiqueta = (r.titulo && String(r.titulo).trim()) || `Película #${r.pelicula_id}`;
    mapaResenas.set(etiqueta, (mapaResenas.get(etiqueta) || 0) + 1);
  }
  const topResenasArr = [...mapaResenas.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  return res.status(200).json({
    supabaseConectado,
    kpis: {
      totalResenas: Array.isArray(resenas) ? resenas.length : 0,
      totalFavoritos: Array.isArray(favoritos) ? favoritos.length : 0,
      totalBusquedas: Array.isArray(busquedas) ? busquedas.length : 0,
      totalClicks
    },
    graficos: {
      topGeneros,
      topFavoritos: {
        labels: topFavoritosArr.map(x => x[0]),
        values: topFavoritosArr.map(x => x[1])
      },
      topBusquedas: {
        labels: topBusquedasArr.map(x => x[0]),
        values: topBusquedasArr.map(x => x[1])
      },
      topResenas: {
        labels: topResenasArr.map(x => x[0]),
        values: topResenasArr.map(x => x[1])
      }
    }
  });
}