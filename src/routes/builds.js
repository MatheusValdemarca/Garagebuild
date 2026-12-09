const express = require('express');
const db = require('../../database/db');
const { autenticar, apenasAdmin } = require('../middlewares/auth');
const { textoValido, idValido } = require('../validacao');

const router = express.Router();

const STATUS = ['planejando', 'em_montagem', 'concluido'];

// Todas as rotas deste arquivo exigem login (sem login -> 401)
router.use(autenticar);

// ---------- funções de apoio ----------

// Valida os campos que o cliente pode editar no projeto
function validarProjeto(corpo) {
  const { car_model, engine, goal } = corpo || {};

  const modelo = textoValido(car_model, 2, 80);
  if (!modelo) return { erro: 'O modelo do carro é obrigatório (2 a 80 caracteres).' };

  const motor = textoValido(engine, 2, 80);
  if (!motor) return { erro: 'O motor é obrigatório (2 a 80 caracteres).' };

  let objetivo = null; // o objetivo é opcional
  if (goal !== undefined && goal !== null && goal !== '') {
    objetivo = textoValido(goal, 1, 300);
    if (!objetivo) return { erro: 'O objetivo deve ter entre 1 e 300 caracteres (ou ficar em branco).' };
  }

  return { dados: { car_model: modelo, engine: motor, goal: objetivo } };
}

// Devolve o projeto com as peças reservadas e o valor total do orçamento
function detalharProjeto(projeto) {
  const pecas = db.prepare(`
    SELECT bp.id, bp.part_id, p.name, p.category, p.price, bp.quantity,
           ROUND(bp.quantity * p.price, 2) AS subtotal
    FROM build_parts bp
    JOIN parts p ON p.id = bp.part_id
    WHERE bp.build_id = ?
    ORDER BY bp.id
  `).all(projeto.id);

  const total = Math.round(pecas.reduce((soma, peca) => soma + peca.subtotal, 0) * 100) / 100;
  return { ...projeto, parts: pecas, total };
}

// Middleware: valida o ID da URL e carrega o projeto (400 se o ID for inválido, 404 se não existir)
function carregarProjeto(req, res, next) {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido.' });

  const projeto = db.prepare('SELECT * FROM builds WHERE id = ?').get(id);
  if (!projeto) return res.status(404).json({ erro: 'Projeto não encontrado.' });

  req.build = projeto;
  next();
}

// Middleware: só o dono do projeto pode continuar (senão 403)
function apenasDono(req, res, next) {
  if (req.build.user_id !== req.user.id) {
    return res.status(403).json({ erro: 'Você só pode alterar os seus próprios projetos.' });
  }
  next();
}

// Excluir projeto: devolve as peças reservadas ao estoque e apaga, tudo numa transação
const excluirProjeto = db.transaction((projetoId) => {
  const reservas = db.prepare('SELECT part_id, quantity FROM build_parts WHERE build_id = ?').all(projetoId);
  const devolver = db.prepare('UPDATE parts SET stock = stock + ? WHERE id = ?');
  for (const reserva of reservas) {
    devolver.run(reserva.quantity, reserva.part_id);
  }
  // as linhas de build_parts somem junto (ON DELETE CASCADE)
  db.prepare('DELETE FROM builds WHERE id = ?').run(projetoId);
});


// Reservar peça: confere o estoque, desconta e registra a reserva, tudo numa transação
const QUANTIDADE_MAXIMA = 1000;

const reservarPeca = db.transaction((projetoId, pecaId, quantidade) => {
  const peca = db.prepare('SELECT stock FROM parts WHERE id = ?').get(pecaId);
  if (!peca) {
    return { codigo: 404, erro: 'Peça não encontrada.' };
  }
  if (peca.stock < quantidade) {
    return { codigo: 409, erro: `Estoque insuficiente. Disponível: ${peca.stock}.` };
  }

  // 1) desconta do estoque
  db.prepare('UPDATE parts SET stock = stock - ? WHERE id = ?').run(quantidade, pecaId);

  // 2) registra no projeto (se a peça já estava no projeto, soma a quantidade)
  const jaReservada = db
    .prepare('SELECT id FROM build_parts WHERE build_id = ? AND part_id = ?')
    .get(projetoId, pecaId);

  if (jaReservada) {
    db.prepare('UPDATE build_parts SET quantity = quantity + ? WHERE id = ?').run(quantidade, jaReservada.id);
  } else {
    db.prepare('INSERT INTO build_parts (build_id, part_id, quantity) VALUES (?, ?, ?)')
      .run(projetoId, pecaId, quantidade);
  }

  return { ok: true };
});

// Remover peça do projeto: devolve a quantidade ao estoque e apaga a reserva, numa transação
const devolverPeca = db.transaction((projetoId, pecaId) => {
  const reserva = db
    .prepare('SELECT id, quantity FROM build_parts WHERE build_id = ? AND part_id = ?')
    .get(projetoId, pecaId);
  if (!reserva) return false;

  db.prepare('UPDATE parts SET stock = stock + ? WHERE id = ?').run(reserva.quantity, pecaId);
  db.prepare('DELETE FROM build_parts WHERE id = ?').run(reserva.id);
  return true;
});

// ---------- rotas ----------

// GET /api/builds?status=planejando -> cliente vê os seus; admin vê todos
router.get('/', (req, res) => {
  const { status } = req.query;
  if (status !== undefined && !STATUS.includes(status)) {
    return res.status(400).json({ erro: `Status inválido. Use um destes: ${STATUS.join(', ')}.` });
  }

  // O SQL é montado só com textos fixos; os valores digitados vão sempre como parâmetros (?)
  const condicoes = [];
  const valores = [];
  if (req.user.role !== 'admin') {
    condicoes.push('b.user_id = ?');
    valores.push(req.user.id);
  }
  if (status !== undefined) {
    condicoes.push('b.status = ?');
    valores.push(status);
  }
  const where = condicoes.length ? 'WHERE ' + condicoes.join(' AND ') : '';

  const lista = db.prepare(`
    SELECT b.*, u.name AS owner_name, u.email AS owner_email,
           ROUND(COALESCE((SELECT SUM(bp.quantity * p.price)
                           FROM build_parts bp JOIN parts p ON p.id = bp.part_id
                           WHERE bp.build_id = b.id), 0), 2) AS total
    FROM builds b
    JOIN users u ON u.id = b.user_id
    ${where}
    ORDER BY b.id DESC
  `).all(...valores);

  res.status(200).json(lista);
});

// GET /api/builds/:id -> detalhes com peças e total (dono ou admin)
router.get('/:id', carregarProjeto, (req, res) => {
  if (req.user.role !== 'admin' && req.build.user_id !== req.user.id) {
    return res.status(403).json({ erro: 'Você só pode ver os seus próprios projetos.' });
  }
  res.status(200).json(detalharProjeto(req.build));
});

// POST /api/builds -> cria projeto do usuário logado
router.post('/', (req, res) => {
  const { dados, erro } = validarProjeto(req.body);
  if (erro) return res.status(400).json({ erro });

  // user_id vem do token e o status começa sempre em 'planejando' (nunca do corpo da requisição)
  const resultado = db
    .prepare("INSERT INTO builds (user_id, car_model, engine, goal, status) VALUES (?, ?, ?, ?, 'planejando')")
    .run(req.user.id, dados.car_model, dados.engine, dados.goal);

  const projeto = db.prepare('SELECT * FROM builds WHERE id = ?').get(resultado.lastInsertRowid);
  res.status(201).json(detalharProjeto(projeto));
});

// PUT /api/builds/:id -> substitui os dados editáveis do projeto (só o dono)
router.put('/:id', carregarProjeto, apenasDono, (req, res) => {
  const { dados, erro } = validarProjeto(req.body);
  if (erro) return res.status(400).json({ erro });

  db.prepare('UPDATE builds SET car_model = ?, engine = ?, goal = ? WHERE id = ?')
    .run(dados.car_model, dados.engine, dados.goal, req.build.id);

  const projeto = db.prepare('SELECT * FROM builds WHERE id = ?').get(req.build.id);
  res.status(200).json(detalharProjeto(projeto));
});

// PATCH /api/builds/:id/status -> muda só o status (somente admin)
router.patch('/:id/status', apenasAdmin, carregarProjeto, (req, res) => {
  const { status } = req.body || {};
  if (!STATUS.includes(status)) {
    return res.status(400).json({ erro: `Status inválido. Use um destes: ${STATUS.join(', ')}.` });
  }

  db.prepare('UPDATE builds SET status = ? WHERE id = ?').run(status, req.build.id);

  const projeto = db.prepare('SELECT * FROM builds WHERE id = ?').get(req.build.id);
  res.status(200).json(detalharProjeto(projeto));
});

// DELETE /api/builds/:id -> exclui o projeto e devolve as peças ao estoque (só o dono)
router.delete('/:id', carregarProjeto, apenasDono, (req, res) => {
  excluirProjeto(req.build.id);
  res.status(204).end();
});

// POST /api/builds/:id/parts -> reserva uma peça no projeto (só o dono)
router.post('/:id/parts', carregarProjeto, apenasDono, (req, res) => {
  const { part_id, quantity } = req.body || {};

  if (!Number.isInteger(part_id) || part_id <= 0) {
    return res.status(400).json({ erro: 'part_id deve ser um número inteiro positivo.' });
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > QUANTIDADE_MAXIMA) {
    return res.status(400).json({ erro: `A quantidade deve ser um número inteiro entre 1 e ${QUANTIDADE_MAXIMA}.` });
  }

  const resultado = reservarPeca(req.build.id, part_id, quantity);
  if (resultado.erro) {
    return res.status(resultado.codigo).json({ erro: resultado.erro });
  }

  res.status(201).json(detalharProjeto(req.build));
});

// DELETE /api/builds/:id/parts/:partId -> remove a peça do projeto e devolve ao estoque (só o dono)
router.delete('/:id/parts/:partId', carregarProjeto, apenasDono, (req, res) => {
  const pecaId = idValido(req.params.partId);
  if (!pecaId) return res.status(400).json({ erro: 'ID da peça inválido.' });

  if (!devolverPeca(req.build.id, pecaId)) {
    return res.status(404).json({ erro: 'Essa peça não está reservada neste projeto.' });
  }

  res.status(204).end();
});

module.exports = router;