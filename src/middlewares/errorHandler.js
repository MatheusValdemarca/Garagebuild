// Rota /api/... que não existe -> 404
function rotaNaoEncontrada(req, res) {
  res.status(404).json({ erro: 'Rota não encontrada.' });
}

// Tratador global de erros (o Express reconhece pelos 4 parâmetros)
function tratadorDeErros(err, req, res, next) {
  // JSON mal formatado no corpo da requisição é erro do cliente -> 400
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'JSON inválido no corpo da requisição.' });
  }

  // Corpo da requisição maior que o limite configurado em express.json -> 413
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ erro: 'Os dados enviados excedem o tamanho máximo permitido.' });
  }

  console.error(err); // o detalhe do erro fica só no terminal do servidor
  res.status(500).json({ erro: 'Erro interno do servidor.' });
}

module.exports = { rotaNaoEncontrada, tratadorDeErros };