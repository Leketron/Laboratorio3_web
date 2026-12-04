module.exports = async (req, res) => {
  const q = req.query.q;
  if (!q) return res.status(400).json({ error: "Falta el parámetro q" });

  const url = `https://api.themoviedb.org/3/search/movie?api_key=${process.env.TMDB_API_KEY}&language=es-ES&query=${encodeURIComponent(q)}`;
  const respuesta = await fetch(url);
  const datos = await respuesta.json();
  res.status(200).json(datos);
};