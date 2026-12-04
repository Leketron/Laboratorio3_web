module.exports = async (req, res) => {
  const url = `https://api.themoviedb.org/3/movie/popular?api_key=${process.env.TMDB_API_KEY}&language=es-ES&page=1`;
  const respuesta = await fetch(url);
  res.status(200).json(await respuesta.json());
};