const CLAVE_SESION = "dragonfilms_sesion";

function sesion() {
  try { return JSON.parse(localStorage.getItem(CLAVE_SESION)); } catch (e) { return null; }
}

function guardarSesion(s) {
  localStorage.setItem(CLAVE_SESION, JSON.stringify(s));
}

function cerrarSesion() {
  localStorage.removeItem(CLAVE_SESION);
  sessionStorage.removeItem("dragonfilms_entrado");
  location.href = "landing.html";
}

// Devuelve un token vigente (lo renueva si venció) o null
async function tokenValido() {
  const s = sesion();
  if (!s) return null;
  const ahora = Math.floor(Date.now() / 1000);
  if (s.expires_at && s.expires_at - 60 > ahora) return s.access_token;
  try {
    const r = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accion: "refresh", refresh_token: s.refresh_token }),
    });
    const d = await r.json();
    if (!r.ok || !d.access_token) { localStorage.removeItem(CLAVE_SESION); return null; }
    guardarSesion(d);
    return d.access_token;
  } catch (e) {
    return null;
  }
}

// fetch a nuestra API mandando la sesión del usuario
async function apiFetch(url, opciones = {}) {
  const token = await tokenValido();
  const headers = { ...(opciones.headers || {}) };
  if (token) headers.Authorization = "Bearer " + token;
  return fetch(url, { ...opciones, headers });
}

// Agrega al menú el nombre del usuario y "Salir", o el link "Ingresar"
function pintarMenu() {
  const menu = document.querySelector(".menu");
  if (!menu) return;
  const zona = document.createElement("span");
  zona.className = "zona-usuario";
  const s = sesion();

  if (s && s.user) {
    const nombre = document.createElement("span");
    nombre.className = "nav-link nombre-usuario";
    nombre.textContent = s.user.nombre;
    const salir = document.createElement("a");
    salir.href = "#";
    salir.className = "nav-link";
    salir.textContent = "Salir";
    salir.addEventListener("click", e => { e.preventDefault(); cerrarSesion(); });
    zona.append(nombre, salir);
  } else if (!location.pathname.endsWith("login.html")) {
    const entrar = document.createElement("a");
    entrar.className = "nav-link";
    entrar.textContent = "Ingresar";
    entrar.href = "login.html?volver=" + encodeURIComponent(location.pathname.replace(/^\//, "") + location.search);
    zona.append(entrar);
  }
  menu.appendChild(zona);
}

document.addEventListener("DOMContentLoaded", pintarMenu);