function usuarioId() {
  try {
    let id = localStorage.getItem("dragonfilms_usuario");
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("dragonfilms_usuario", id);
    }
    return id;
  } catch (e) {
    return null;
  }
}