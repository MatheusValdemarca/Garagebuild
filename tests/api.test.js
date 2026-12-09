const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const PORTA_TESTE = 3099;
const BASE_URL = `http://localhost:${PORTA_TESTE}`;
const BANCO_TESTE = path.join(__dirname, 'garagebuild.test.db');

let servidor;

// Função auxiliar para fazer requisições HTTP na API de teste
async function api(caminho, { method = 'GET', body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;

  const resposta = await fetch(`${BASE_URL}${caminho}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const setCookie = resposta.headers.get('set-cookie');
  const tipo = resposta.headers.get('content-type') || '';
  const dados = tipo.includes('application/json') ? await resposta.json() : null;

  return {
    status: resposta.status,
    dados,
    setCookie,
    cookie: setCookie ? setCookie.split(';')[0] : null
  };
}

// Espera o servidor temporário terminar de subir antes de começar os testes
async function aguardarServidor() {
  for (let tentativa = 0; tentativa < 50; tentativa++) {
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return;
    } catch {
      // servidor ainda inicializando
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error('O servidor de teste não respondeu a tempo.');
}

describe('GarageBuild — Testes Automatizados da API', () => {
  before(async () => {
    // Garante um banco zerado (apenas com schema + seed) antes dos testes
    fs.rmSync(BANCO_TESTE, { force: true });

    servidor = spawn(process.execPath, ['server.js'], {
      cwd: path.join(__dirname, '..'),
      env: {
        ...process.env,
        PORT: String(PORTA_TESTE),
        NODE_ENV: 'test',
        JWT_SECRET: 'segredo-exclusivo-para-testes-automatizados',
        DB_PATH: BANCO_TESTE,
        DISABLE_HTTPS: 'true'
      },
      stdio: ['ignore', 'pipe', 'pipe']
    });

    await aguardarServidor();
  });

  after(async () => {
    if (servidor) {
      await new Promise((resolve) => {
        servidor.once('close', resolve);
        servidor.kill();
      });
    }
    // Apaga o banco temporário após encerrar os testes
    fs.rmSync(BANCO_TESTE, { force: true });
  });

  it('1. GET /api/health responde 200 com status ok e banco populado', async () => {
    const res = await api('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.dados.status, 'ok');
    assert.equal(res.dados.banco.pecas, 18);
  });

  it('2. GET /api/parts lista 18 peças e filtra por categoria (200 e 400)', async () => {
    const todas = await api('/api/parts');
    assert.equal(todas.status, 200);
    assert.equal(todas.dados.length, 18);

    const turbo = await api('/api/parts?category=Turbo');
    assert.equal(turbo.status, 200);
    assert.equal(turbo.dados.length, 4);

    const invalida = await api('/api/parts?category=Pintura');
    assert.equal(invalida.status, 400);
  });

  it('3. GET /api/parts/:id devolve 400 para ID malformado e 404 para inexistente', async () => {
    const ruim = await api('/api/parts/abc');
    assert.equal(ruim.status, 400);

    const naoExiste = await api('/api/parts/999');
    assert.equal(naoExiste.status, 404);
  });

  it('4. POST /api/auth/register cria cliente (ignora role admin), barra duplicado (409) e barra textos gigantes (400 e 413)', async () => {
    const criado = await api('/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Maria Teste',
        email: 'maria.auto@teste.com',
        password: '123456',
        role: 'admin' // tentativa de burlar o papel: servidor deve ignorar
      }
    });
    assert.equal(criado.status, 201);
    assert.equal(criado.dados.role, 'cliente');

    const duplicado = await api('/api/auth/register', {
      method: 'POST',
      body: { name: 'Outra Maria', email: 'maria.auto@teste.com', password: '123456' }
    });
    assert.equal(duplicado.status, 409);

    const nomeGigante = await api('/api/auth/register', {
      method: 'POST',
      body: { name: 'A'.repeat(100), email: 'gigante@teste.com', password: '123456' }
    });
    assert.equal(nomeGigante.status, 400);

    const payloadGigante = await api('/api/auth/register', {
      method: 'POST',
      body: { name: 'A'.repeat(60000), email: 'mega@teste.com', password: '123456' }
    });
    assert.equal(payloadGigante.status, 413);
  });

  it('5. Autenticação: sem login dá 401; login grava cookie HttpOnly e libera /api/auth/me', async () => {
    const semLogin = await api('/api/auth/me');
    assert.equal(semLogin.status, 401);

    const senhaErrada = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'cliente@garagebuild.com', password: 'errada' }
    });
    assert.equal(senhaErrada.status, 401);

    const login = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'cliente@garagebuild.com', password: 'cliente123' }
    });
    assert.equal(login.status, 200);
    assert.match(login.setCookie, /HttpOnly/i);

    const me = await api('/api/auth/me', { cookie: login.cookie });
    assert.equal(me.status, 200);
    assert.equal(me.dados.email, 'cliente@garagebuild.com');
  });

  it('6. Autorização (403): cliente comum não pode cadastrar peças nem alterar status', async () => {
    const login = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'cliente@garagebuild.com', password: 'cliente123' }
    });

    const criarPeca = await api('/api/parts', {
      method: 'POST',
      cookie: login.cookie,
      body: { name: 'Peça Proibida', category: 'Motor', price: 100, stock: 2 }
    });
    assert.equal(criarPeca.status, 403);

    const mudarStatus = await api('/api/builds/1/status', {
      method: 'PATCH',
      cookie: login.cookie,
      body: { status: 'concluido' }
    });
    assert.equal(mudarStatus.status, 403);
  });

  it('7. Fluxo completo do cliente: criar projeto, editar (PUT), reservar/devolver peças (transação + 409) e excluir devolvendo estoque', async () => {
    const login = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'cliente@garagebuild.com', password: 'cliente123' }
    });
    const cookie = login.cookie;

    // Criar projeto
    const criado = await api('/api/builds', {
      method: 'POST',
      cookie,
      body: { car_model: 'VW Gol G3', engine: 'AP 1.8', goal: 'Aspirado' }
    });
    assert.equal(criado.status, 201);
    assert.equal(criado.dados.status, 'planejando');
    const buildId = criado.dados.id;

    // Editar projeto (PUT)
    const editado = await api(`/api/builds/${buildId}`, {
      method: 'PUT',
      cookie,
      body: { car_model: 'VW Gol G3 Turbo', engine: 'AP 1.8', goal: '250 cv' }
    });
    assert.equal(editado.status, 200);
    assert.equal(editado.dados.car_model, 'VW Gol G3 Turbo');

    // Reservar 2 Intercoolers (peça 2, estoque inicial 5, preço 1650)
    const reserva = await api(`/api/builds/${buildId}/parts`, {
      method: 'POST',
      cookie,
      body: { part_id: 2, quantity: 2 }
    });
    assert.equal(reserva.status, 201);
    assert.equal(reserva.dados.total, 3300);

    // Conferir baixa no estoque (5 -> 3)
    const pecaDepois = await api('/api/parts/2');
    assert.equal(pecaDepois.dados.stock, 3);

    // Tentar reservar mais do que existe -> 409 Conflict
    const semEstoque = await api(`/api/builds/${buildId}/parts`, {
      method: 'POST',
      cookie,
      body: { part_id: 2, quantity: 10 }
    });
    assert.equal(semEstoque.status, 409);

    // Tentar reservar peça com estoque 0 (Rail de Combustível, ID 6) -> 409 Conflict
    const estoqueZero = await api(`/api/builds/${buildId}/parts`, {
      method: 'POST',
      cookie,
      body: { part_id: 6, quantity: 1 }
    });
    assert.equal(estoqueZero.status, 409);

    // Devolver Intercoolers -> 204 e estoque volta para 5
    const devolucao = await api(`/api/builds/${buildId}/parts/2`, {
      method: 'DELETE',
      cookie
    });
    assert.equal(devolucao.status, 204);

    const pecaRestaurada = await api('/api/parts/2');
    assert.equal(pecaRestaurada.dados.stock, 5);

    // Reservar o único Kit de Freio (ID 8, estoque 1 -> 0) e excluir o projeto inteiro
    const reservaFreio = await api(`/api/builds/${buildId}/parts`, {
      method: 'POST',
      cookie,
      body: { part_id: 8, quantity: 1 }
    });
    assert.equal(reservaFreio.status, 201);
    assert.equal((await api('/api/parts/8')).dados.stock, 0);

    const exclusao = await api(`/api/builds/${buildId}`, {
      method: 'DELETE',
      cookie
    });
    assert.equal(exclusao.status, 204);

    // A transação de exclusão precisa ter devolvido o Kit de Freio ao estoque (0 -> 1)
    assert.equal((await api('/api/parts/8')).dados.stock, 1);
  });

  it('8. Fluxo do Admin: CRUD de peças, bloqueio 409 em peça reservada, alterar status e 403 ao editar projeto alheio', async () => {
    const login = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@garagebuild.com', password: 'admin123' }
    });
    const cookie = login.cookie;

    // Cadastrar peça nova
    const nova = await api('/api/parts', {
      method: 'POST',
      cookie,
      body: { name: 'Embreagem Cerâmica', category: 'Motor', price: 1250, stock: 3 }
    });
    assert.equal(nova.status, 201);

    // Atualizar estoque com PATCH
    const atualizada = await api(`/api/parts/${nova.dados.id}`, {
      method: 'PATCH',
      cookie,
      body: { stock: 7 }
    });
    assert.equal(atualizada.status, 200);
    assert.equal(atualizada.dados.stock, 7);

    // Tentar apagar Turbina (ID 1, reservada no projeto 1) -> 409
    const bloqueada = await api('/api/parts/1', { method: 'DELETE', cookie });
    assert.equal(bloqueada.status, 409);

    // Apagar a peça nova de teste -> 204
    const apagada = await api(`/api/parts/${nova.dados.id}`, { method: 'DELETE', cookie });
    assert.equal(apagada.status, 204);

    // Alterar status do projeto 1 -> 200
    const status = await api('/api/builds/1/status', {
      method: 'PATCH',
      cookie,
      body: { status: 'em_montagem' }
    });
    assert.equal(status.status, 200);
    assert.equal(status.dados.status, 'em_montagem');

    // Admin não pode alterar dados do carro de um cliente (apenasDono -> 403)
    const editarAlheio = await api('/api/builds/1', {
      method: 'PUT',
      cookie,
      body: { car_model: 'Tentativa Admin', engine: '2.0', goal: '' }
    });
    assert.equal(editarAlheio.status, 403);
  });

  it('9. Rota /api inexistente devolve 404', async () => {
    const res = await api('/api/rota-que-nao-existe');
    assert.equal(res.status, 404);
  });
});