const jwt = require('jsonwebtoken');

// Exige que o usuário esteja logado. Sem login válido -> 401.
function autenticar(req, res, next) {
  const token = req.cookies.token; // o cookie HttpOnly enviado pelo navegador

  if (!token) {
    return res.status(401).json({ erro: 'Você precisa estar logado.' });
  }

  try {
    const dados = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    req.user = { id: dados.id, role: dados.role }; // fica disponível nas próximas funções
    next();
  } catch (erro) {
    return res.status(401).json({ erro: 'Sessão inválida ou expirada. Faça login novamente.' });
  }
}

// Exige perfil admin. Sempre usar DEPOIS do autenticar. Cliente -> 403.
function apenasAdmin(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ erro: 'Acesso restrito ao administrador.' });
  }
  next();
}

module.exports = { autenticar, apenasAdmin };