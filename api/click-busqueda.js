export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método no permitido" });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return res.status(200).json({ ok: false, motivo: "Sin config Supabase" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const peliculaId = String(body.pelicula_id || "").trim();
    const tituloPelicula = String(body.titulo || "").trim();
    const termino = String(body.termino || "").trim();

    if (!peliculaId && !tituloPelicula) {
      return res.status(400).json({ error: "Falta pelicula_id o titulo" });
    }

    const headers = {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      "Content-Type": "application/json",
      Prefer: "return=representation"
    };

    // Buscamos si ya existe un registro para esa película o término
    const filtro = peliculaId
      ? `pelicula_id=eq.${encodeURIComponent(peliculaId)}`
      : `titulo_pelicula=eq.${encodeURIComponent(tituloPelicula)}`;

    const buscarRes = await fetch(
      `${supabaseUrl}/rest/v1/busquedas?select=id,clicks,termino,titulo_pelicula&${filtro}&limit=1`,
      { headers }
    );

    if (buscarRes.ok) {
      const existentes = await buscarRes.json();
      if (Array.isArray(existentes) && existentes.length > 0) {
        const actual = existentes[0];
        const nuevosClicks = (Number(actual.clicks) || 0) + 1;
        await fetch(`${supabaseUrl}/rest/v1/busquedas?id=eq.${encodeURIComponent(actual.id)}`, {
          method: "PATCH",
          headers,
          body: JSON.stringify({
            clicks: nuevosClicks,
            termino: actual.termino || termino || null,
            titulo_pelicula: actual.titulo_pelicula || tituloPelicula || null
          })
        });
        return res.status(200).json({ ok: true, clicks: nuevosClicks });
      }
    }

    // Si no existía aún, creamos el registro con clicks = 1
    await fetch(`${supabaseUrl}/rest/v1/busquedas`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        termino: termino || null,
        titulo_pelicula: tituloPelicula || null,
        pelicula_id: peliculaId || null,
        clicks: 1
      })
    });

    return res.status(200).json({ ok: true, clicks: 1 });
  } catch (e) {
    return res.status(500).json({ error: "Error registrando click" });
  }
}