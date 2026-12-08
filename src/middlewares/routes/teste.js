// ROTAS TEMPORÁRIAS só para testar os middlewares. Apague este arquivo depois de testar.
const express = require('express');
const { autenticar, apenasAdmin } = require('../middlewares/auth');

const router = express.Router();

// Qualquer usuário logado
router.get('/logado', autenticar, (req, res) => {
  res.status(200).json({ mensagem: 'Você está logado.', usuario: req.user });
});

// Somente admin
router.get('/admin', autenticar, apenasAdmin, (req, res) => {
  res.status(200).json({ mensagem: 'Você é admin.' });
});

// Força um erro para testar o tratador global (500)
router.get('/erro', () => {
  throw new Error('Erro de teste');
});

module.exports = router;