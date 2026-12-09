const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../../database/db');
const { autenticar } = require('../middlewares/auth');

const router = express.Router();

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UM_DIA = 24 * 60 * 60 * 1000;

// Configurações de segurança do cookie
function opcoesDoCookie(req) {
  return {
    httpOnly: true,                                              // JavaScript do navegador não consegue ler
    sameSite: 'lax',                                             // ajuda a evitar ataques CSRF
    secure: req.secure || process.env.NODE_ENV === 'production'  // exige HTTPS quando a conexão é segura
  };
}

// POST /api/auth/register -> cria um usuário comum (cliente)
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body || {};

  const nome = typeof name === 'string' ? name.trim() : '';
  const emailLimpo = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!nome || !emailLimpo || !password) {
    return res.status(400).json({ erro: 'Nome, e-mail e senha são obrigatórios.' });
  }
  if (nome.length < 2 || nome.length > 80) {
    return res.status(400).json({ erro: 'O nome deve ter entre 2 e 80 caracteres.' });
  }
  if (emailLimpo.length > 120 || !EMAIL_VALIDO.test(emailLimpo)) {
    return res.status(400).json({ erro: 'E-mail inválido (máximo de 120 caracteres).' });
  }
  // bcrypt ignora o que passar de 72 bytes, então travamos o máximo em 72 caracteres
  if (typeof password !== 'string' || password.length < 6 || password.length > 72) {
    return res.status(400).json({ erro: 'A senha deve ter entre 6 e 72 caracteres.' });
  }

  const jaExiste = db.prepare('SELECT id FROM users WHERE email = ?').get(emailLimpo);
  if (jaExiste) {
    return res.status(409).json({ erro: 'Este e-mail já está cadastrado.' });
  }

  const hash = await bcrypt.hash(password, 10);

  // O perfil é sempre 'cliente': nunca aceitamos o role vindo do corpo da requisição
  const resultado = db
    .prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'cliente')")
    .run(nome, emailLimpo, hash);

  res.status(201).json({
    id: Number(resultado.lastInsertRowid),
    name: nome,
    email: emailLimpo,
    role: 'cliente'
  });
});

// POST /api/auth/login -> confere a senha e grava o JWT no cookie
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};

  const emailLimpo = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!emailLimpo || typeof password !== 'string' || !password) {
    return res.status(400).json({ erro: 'E-mail e senha são obrigatórios.' });
  }

  if (emailLimpo.length > 120 || password.length > 72) {
    return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
  }

  const usuario = db.prepare('SELECT * FROM users WHERE email = ?').get(emailLimpo);
  const senhaConfere = usuario ? await bcrypt.compare(password, usuario.password_hash) : false;

  // Mesma mensagem para e-mail errado e senha errada (não revela qual dos dois falhou)
  if (!senhaConfere) {
    return res.status(401).json({ erro: 'E-mail ou senha incorretos.' });
  }

  const token = jwt.sign(
    { id: usuario.id, role: usuario.role },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );

  res.cookie('token', token, { ...opcoesDoCookie(req), maxAge: UM_DIA });

  res.status(200).json({
    id: usuario.id,
    name: usuario.name,
    email: usuario.email,
    role: usuario.role
  });
});

// POST /api/auth/logout -> apaga o cookie
router.post('/logout', (req, res) => {
  res.clearCookie('token', opcoesDoCookie(req));
  res.status(200).json({ mensagem: 'Logout realizado com sucesso.' });
});

// GET /api/auth/me -> devolve quem está logado
router.get('/me', autenticar, (req, res) => {
  const usuario = db
    .prepare('SELECT id, name, email, role FROM users WHERE id = ?')
    .get(req.user.id);

  if (!usuario) {
    return res.status(401).json({ erro: 'Usuário não encontrado. Faça login novamente.' });
  }

  res.status(200).json(usuario);
});

module.exports = router;