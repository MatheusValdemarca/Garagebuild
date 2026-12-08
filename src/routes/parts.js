const express = require('express');
const db = require('../../database/db');
const { autenticar, apenasAdmin } = require('../middlewares/auth');
const { textoValido, idValido } = require('../validacao');

const router = express.Router();

const CATEGORIAS = ['Motor', 'Turbo', 'Injeção', 'Suspensão', 'Freios'];
const PRECO_MAXIMO = 1000000;
const ESTOQUE_MAXIMO = 100000;

// Valida os campos do corpo da requisição. Devolve { dados } ou { erro }.
// parcial = false (POST): todos os campos são obrigatórios
// parcial = true  (PATCH): valida só os campos que foram enviados
function validarPeca(corpo, parcial) {
  const { name, category, price, stock } = corpo || {};
  const dados = {};

  if (!parcial || name !== undefined) {
    const nome = textoValido(name, 2, 100);
    if (!nome) return { erro: 'O nome é obrigatório e deve ter entre 2 e 100 caracteres.' };
    dados.name = nome;
  }
  if (!parcial || category !== undefined) {
    if (!CATEGORIAS.includes(category)) {
      return { erro: `Categoria inválida. Use uma destas: ${CATEGORIAS.join(', ')}.` };
    }
    dados.category = category;
  }
  if (!parcial || price !== undefined) {
    if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0 || price > PRECO_MAXIMO) {
      return { erro: `O preço deve ser um número maior que 0 e no máximo ${PRECO_MAXIMO}.` };
    }
    dados.price = Math.round(price * 100) / 100;
  }
  if (!parcial || stock !== undefined) {
    if (!Number.isInteger(stock) || stock < 0 || stock > ESTOQUE_MAXIMO) {
      return { erro: `O estoque deve ser um número inteiro entre 0 e ${ESTOQUE_MAXIMO}.` };
    }
    dados.stock = stock;
  }
  return { dados };
}

// GET /api/parts?category=Turbo -> lista o catálogo (público)
router.get('/', (req, res) => {
  const { category } = req.query;

  if (category === undefined) {
    return res.status(200).json(db.prepare('SELECT * FROM parts ORDER BY id').all());
  }
  if (!CATEGORIAS.includes(category)) {
    return res.status(400).json({ erro: `Categoria inválida. Use uma destas: ${CATEGORIAS.join(', ')}.` });
  }
  const lista = db.prepare('SELECT * FROM parts WHERE category = ? ORDER BY id').all(category);
  res.status(200).json(lista);
});

// GET /api/parts/:id -> uma peça (público)
router.get('/:id', (req, res) => {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido.' });

  const peca = db.prepare('SELECT * FROM parts WHERE id = ?').get(id);
  if (!peca) return res.status(404).json({ erro: 'Peça não encontrada.' });

  res.status(200).json(peca);
});

// POST /api/parts -> cadastra peça (somente admin)
router.post('/', autenticar, apenasAdmin, (req, res) => {
  const { dados, erro } = validarPeca(req.body, false);
  if (erro) return res.status(400).json({ erro });

  const resultado = db
    .prepare('INSERT INTO parts (name, category, price, stock) VALUES (?, ?, ?, ?)')
    .run(dados.name, dados.category, dados.price, dados.stock);

  const peca = db.prepare('SELECT * FROM parts WHERE id = ?').get(resultado.lastInsertRowid);
  res.status(201).json(peca);
});

// PATCH /api/parts/:id -> altera só os campos enviados (somente admin)
router.patch('/:id', autenticar, apenasAdmin, (req, res) => {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido.' });

  const atual = db.prepare('SELECT * FROM parts WHERE id = ?').get(id);
  if (!atual) return res.status(404).json({ erro: 'Peça não encontrada.' });

  const { dados, erro } = validarPeca(req.body, true);
  if (erro) return res.status(400).json({ erro });
  if (Object.keys(dados).length === 0) {
    return res.status(400).json({ erro: 'Envie ao menos um campo para atualizar (name, category, price ou stock).' });
  }

  const novo = { ...atual, ...dados }; // mantém o que não foi enviado
  db.prepare('UPDATE parts SET name = ?, category = ?, price = ?, stock = ? WHERE id = ?')
    .run(novo.name, novo.category, novo.price, novo.stock, id);

  res.status(200).json(novo);
});

// DELETE /api/parts/:id -> remove peça (somente admin)
router.delete('/:id', autenticar, apenasAdmin, (req, res) => {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido.' });

  const peca = db.prepare('SELECT id FROM parts WHERE id = ?').get(id);
  if (!peca) return res.status(404).json({ erro: 'Peça não encontrada.' });

  // Peça reservada em algum projeto não pode ser apagada
  const reservada = db.prepare('SELECT 1 FROM build_parts WHERE part_id = ? LIMIT 1').get(id);
  if (reservada) {
    return res.status(409).json({ erro: 'Não é possível excluir: a peça está reservada em um ou mais projetos.' });
  }

  db.prepare('DELETE FROM parts WHERE id = ?').run(id);
  res.status(204).end();
});

module.exports = router;