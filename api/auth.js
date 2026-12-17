const SB = process.env.SUPABASE_URL;
const headers = {
  apikey: process.env.SUPABASE_PUBLISHABLE_KEY,
  "Content-Type": "application/json",
};

const MENSAJES = {
  invalid_credentials: "Email o contraseña incorrectos",
  user_already_exists: "Ese email ya está registrado",
  weak_password: "La contraseña es demasiado débil",
  over_email_send_rate_limit: "Demasiados intentos, probá en unos minutos",
};

function sesionDe(d) {
  return {
    access_token: d.access_token,
    refresh_token: d.refresh_token,
    expires_at: d.expires_at,
    user: {
      id: d.user.id,
      email: d.user.email,
      nombre: (d.user.user_metadata && d.user.user_metadata.nombre) || d.user.email.split("@")[0],
    },
  };
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido" });
  try {
    const { accion, email, password, nombre, refresh_token } = req.body || {};
    const emailOk = typeof email === "string" && /^\S+@\S+\.\S+$/.test(email);
    const passOk = typeof password === "string" && password.length >= 6;
    let r;

    if (accion === "registro") {
      if (!emailOk || !passOk || typeof nombre !== "string" || !nombre.trim() || nombre.length > 50) {
        return res.status(400).json({ error: "Datos inválidos (la contraseña debe tener al menos 6 caracteres)" });
      }
      r = await fetch(`${SB}/auth/v1/signup`, {
        method: "POST",
        headers,
        body: JSON.stringify({ email, password, data: { nombre: nombre.trim() } }),
      });
    } else if (accion === "login") {
      if (!emailOk || !passOk) return res.status(400).json({ error: "Email o contraseña inválidos" });
      r = await fetch(`${SB}/auth/v1/token?grant_type=password`, {
        method: "POST",
        headers,
        body: JSON.stringify({ email, password }),
      });
    } else if (accion === "refresh") {
      if (typeof refresh_token !== "string" || !refresh_token) return res.status(400).json({ error: "Sesión inválida" });
      r = await fetch(`${SB}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST",
        headers,
        body: JSON.stringify({ refresh_token }),
      });
    } else {
      return res.status(400).json({ error: "Acción inválida" });
    }

    const d = await r.json();
    if (accion === "registro" && r.ok && !d.access_token) {
      return res.status(200).json({ confirmar: true });
    }
    if (!r.ok || !d.access_token) {
      const msg = MENSAJES[d.error_code] || d.msg || d.error_description || "No se pudo completar la operación";
      return res.status(400).json({ error: msg });
    }
    res.status(200).json(sesionDe(d));
  } catch (e) {
    res.status(500).json({ error: "Error interno" });
  }
};