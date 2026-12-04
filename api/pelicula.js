module.exports = async (req, res) => {
  const id = req.query.id;
  if (!id || !/^\d+$/.test(id)) return res.status(400).json({ error: "id inválido" });

  const url = `https://api.themoviedb.org/3/movie/${id}?api_key=${process.env.TMDB_API_KEY}&language=es-ES&append_to_response=videos,reviews&include_video_language=es,en`;
  const respuesta = await fetch(url);
  const datos = await respuesta.json();
  res.status(200).json(datos);
};