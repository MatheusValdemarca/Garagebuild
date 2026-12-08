// Funções pequenas de validação, reutilizadas pelas rotas

// Devolve o texto sem espaços nas pontas, ou null se for inválido (não é texto ou tamanho fora do limite)
function textoValido(valor, minimo, maximo) {
  if (typeof valor !== 'string') return null;
  const texto = valor.trim();
  if (texto.length < minimo || texto.length > maximo) return null;
  return texto;
}

// Devolve o ID como número inteiro positivo, ou null se for inválido ("abc", "1.5", "-3", "0"...)
function idValido(valor) {
  if (!/^[1-9]\d{0,9}$/.test(String(valor))) return null;
  return Number(valor);
}

module.exports = { textoValido, idValido };