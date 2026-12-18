module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Método no permitido" });
  }

  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  const supabaseKey =
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return res.status(200).json({ ok: false, motivo: "Sin config Supabase" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch (_) {
      body = {};
    }
  }
  body = body || {};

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

  try {
    const filtro = peliculaId
      ? `pelicula_id=eq.${encodeURIComponent(peliculaId)}`
      : `titulo_pelicula=eq.${encodeURIComponent(tituloPelicula)}`;

    const buscarRes = await fetch(
      `${supabaseUrl}/rest/v1/busquedas?select=id,clicks,termino,titulo_pelicula&${filtro}&order=id.desc&limit=1`,
      { headers }
    );

    if (buscarRes.ok) {
      const existentes = await buscarRes.json();
      if (Array.isArray(existentes) && existentes.length > 0) {
        const actual = existentes[0];
        const nuevosClicks = (Number(actual.clicks) || 0) + 1;
        const patchRes = await fetch(
          `${supabaseUrl}/rest/v1/busquedas?id=eq.${encodeURIComponent(actual.id)}`,
          {
            method: "PATCH",
            headers,
            body: JSON.stringify({
              clicks: nuevosClicks,
              termino: actual.termino || termino || null,
              titulo_pelicula: actual.titulo_pelicula || tituloPelicula || null
            })
          }
        );

        if (!patchRes.ok) {
          const errText = await patchRes.text();
          return res.status(502).json({ ok: false, etapa: "patch", status: patchRes.status, error: errText });
        }

        return res.status(200).json({ ok: true, id: actual.id, clicks: nuevosClicks });
      }
    }

    const postRes = await fetch(`${supabaseUrl}/rest/v1/busquedas`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        termino: termino || null,
        titulo_pelicula: tituloPelicula || null,
        pelicula_id: peliculaId || null,
        clicks: 1
      })
    });

    if (!postRes.ok) {
      const errText = await postRes.text();
      return res.status(502).json({ ok: false, etapa: "post", status: postRes.status, error: errText });
    }

    const creado = await postRes.json();
    return res.status(200).json({ ok: true, creado, clicks: 1 });
  } catch (e) {
    return res.status(500).json({ ok: false, error: String(e) });
  }
};