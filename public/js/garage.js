const alertaGaragem = document.getElementById('alerta-garagem');
const formNovoProjeto = document.getElementById('form-novo-projeto');
const listaProjetos = document.getElementById('lista-projetos');

const painelDetalhe = document.getElementById('painel-detalhe');
const detalheTitulo = document.getElementById('detalhe-titulo');
const detalheStatus = document.getElementById('detalhe-status');
const detalheInfo = document.getElementById('detalhe-info');
const detalheTotal = document.getElementById('detalhe-total');
const listaPecasProjeto = document.getElementById('lista-pecas-projeto');

const formEditarProjeto = document.getElementById('form-editar-projeto');
const formReservarPeca = document.getElementById('form-reservar-peca');
const selectPeca = document.getElementById('select-peca');
const btnExcluirProjeto = document.getElementById('btn-excluir-projeto');

let usuarioAtual = null;
let projetoSelecionadoId = null;

const ROTULO_STATUS = {
  planejando: { texto: 'Planejando', classe: 'badge' },
  em_montagem: { texto: 'Em montagem', classe: 'badge badge-warn' },
  concluido: { texto: 'Concluído', classe: 'badge badge-ok' }
};

function aplicarBadgeStatus(elemento, status) {
  const info = ROTULO_STATUS[status] || { texto: status, classe: 'badge' };
  elemento.className = info.classe;
  elemento.textContent = info.texto;
}

// Carrega o catálogo atual no <select> para mostrar o estoque sempre atualizado
async function carregarCatalogoSelect() {
  const pecas = await requisicao('/api/parts');
  selectPeca.replaceChildren();

  pecas.forEach((peca) => {
    const option = document.createElement('option');
    option.value = String(peca.id);
    // Mantemos peças com estoque 0 selecionáveis para poder testar o 409 Conflict do servidor
    option.textContent = `${peca.name} — ${formatarPreco(peca.price)} (Estoque: ${peca.stock})`;
    selectPeca.appendChild(option);
  });
}

// Carrega os projetos do próprio usuário logado
async function carregarProjetos() {
  const todos = await requisicao('/api/builds');
  // Se for admin, GET /api/builds devolve todos os clientes; na "Minha Garagem" filtramos só os dele
  const meus = todos.filter((p) => p.user_id === usuarioAtual.id);

  listaProjetos.replaceChildren();

  if (meus.length === 0) {
    const vazio = document.createElement('p');
    vazio.className = 'muted';
    vazio.textContent = 'Você ainda não tem projetos. Crie o primeiro acima!';
    listaProjetos.appendChild(vazio);
    return;
  }

  meus.forEach((projeto) => {
    const card = document.createElement('article');
    card.className = 'card';

    const topo = document.createElement('div');
    topo.className = 'card-top';

    const titulo = document.createElement('h3');
    titulo.textContent = projeto.car_model;

    const statusBadge = document.createElement('span');
    aplicarBadgeStatus(statusBadge, projeto.status);
    topo.append(titulo, statusBadge);

    const motor = document.createElement('p');
    motor.className = 'muted';
    motor.textContent = `Motor: ${projeto.engine}`;

    const total = document.createElement('p');
    total.className = 'price';
    total.textContent = formatarPreco(projeto.total);

    const btnAbrir = document.createElement('button');
    btnAbrir.type = 'button';
    btnAbrir.className = 'btn btn-outline btn-sm';
    btnAbrir.textContent = 'Abrir e gerenciar peças';
    btnAbrir.addEventListener('click', () => abrirDetalheProjeto(projeto.id));

    card.append(topo, motor, total, btnAbrir);
    listaProjetos.appendChild(card);
  });
}

// Renderiza o painel de detalhes de um projeto específico
function renderizarDetalhe(projeto) {
  projetoSelecionadoId = projeto.id;
  painelDetalhe.classList.remove('oculto');

  detalheTitulo.textContent = projeto.car_model;
  aplicarBadgeStatus(detalheStatus, projeto.status);
  detalheInfo.textContent = projeto.goal
    ? `Motor: ${projeto.engine} • Objetivo: ${projeto.goal}`
    : `Motor: ${projeto.engine}`;
  detalheTotal.textContent = formatarPreco(projeto.total);

  // Preenche o formulário de edição (PUT)
  document.getElementById('edit-car-model').value = projeto.car_model;
  document.getElementById('edit-engine').value = projeto.engine;
  document.getElementById('edit-goal').value = projeto.goal || '';

  // Lista peças reservadas
  listaPecasProjeto.replaceChildren();

  if (projeto.parts.length === 0) {
    const vazio = document.createElement('p');
    vazio.className = 'muted';
    vazio.textContent = 'Nenhuma peça reservada neste projeto ainda.';
    listaPecasProjeto.appendChild(vazio);
    return;
  }

  projeto.parts.forEach((item) => {
    const linha = document.createElement('div');
    linha.className = 'item-row';

    const texto = document.createElement('div');
    const nome = document.createElement('strong');
    nome.textContent = item.name;

    const detalhes = document.createElement('p');
    detalhes.className = 'muted';
    detalhes.textContent = `${item.quantity}x ${formatarPreco(item.price)} = ${formatarPreco(item.subtotal)}`;
    texto.append(nome, detalhes);

    const btnRemover = document.createElement('button');
    btnRemover.type = 'button';
    btnRemover.className = 'btn btn-outline btn-sm';
    btnRemover.textContent = 'Devolver ao estoque';
    btnRemover.addEventListener('click', () => devolverPecaDoProjeto(item.part_id));

    linha.append(texto, btnRemover);
    listaPecasProjeto.appendChild(linha);
  });
}

async function abrirDetalheProjeto(id) {
  esconderMensagem(alertaGaragem);
  try {
    const projeto = await requisicao(`/api/builds/${id}`);
    renderizarDetalhe(projeto);
    painelDetalhe.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (erro) {
    mostrarMensagem(alertaGaragem, erro.message, 'erro');
  }
}

async function devolverPecaDoProjeto(partId) {
  esconderMensagem(alertaGaragem);
  try {
    await requisicao(`/api/builds/${projetoSelecionadoId}/parts/${partId}`, {
      method: 'DELETE'
    });
    const projetoAtualizado = await requisicao(`/api/builds/${projetoSelecionadoId}`);
    renderizarDetalhe(projetoAtualizado);
    await Promise.all([carregarCatalogoSelect(), carregarProjetos()]);
    mostrarMensagem(alertaGaragem, 'Peça removida e devolvida ao estoque!', 'sucesso');
  } catch (erro) {
    mostrarMensagem(alertaGaragem, erro.message, 'erro');
  }
}

// POST /api/builds
formNovoProjeto.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  esconderMensagem(alertaGaragem);

  const car_model = document.getElementById('car-model').value.trim();
  const engine = document.getElementById('engine').value.trim();
  const goal = document.getElementById('goal').value.trim();

  try {
    const criado = await requisicao('/api/builds', {
      method: 'POST',
      body: { car_model, engine, goal }
    });
    formNovoProjeto.reset();
    mostrarMensagem(alertaGaragem, 'Projeto criado com sucesso!', 'sucesso');
    await carregarProjetos();
    renderizarDetalhe(criado);
  } catch (erro) {
    mostrarMensagem(alertaGaragem, erro.message, 'erro');
  }
});

// PUT /api/builds/:id
formEditarProjeto.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  esconderMensagem(alertaGaragem);

  const car_model = document.getElementById('edit-car-model').value.trim();
  const engine = document.getElementById('edit-engine').value.trim();
  const goal = document.getElementById('edit-goal').value.trim();

  try {
    const atualizado = await requisicao(`/api/builds/${projetoSelecionadoId}`, {
      method: 'PUT',
      body: { car_model, engine, goal }
    });
    mostrarMensagem(alertaGaragem, 'Dados do projeto atualizados!', 'sucesso');
    renderizarDetalhe(atualizado);
    await carregarProjetos();
  } catch (erro) {
    mostrarMensagem(alertaGaragem, erro.message, 'erro');
  }
});

// POST /api/builds/:id/parts
formReservarPeca.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  esconderMensagem(alertaGaragem);

  const part_id = Number(selectPeca.value);
  const quantity = Number(document.getElementById('qtd-peca').value);

  try {
    const atualizado = await requisicao(`/api/builds/${projetoSelecionadoId}/parts`, {
      method: 'POST',
      body: { part_id, quantity }
    });
    document.getElementById('qtd-peca').value = '1';
    mostrarMensagem(alertaGaragem, 'Peça reservada no projeto!', 'sucesso');
    renderizarDetalhe(atualizado);
    await Promise.all([carregarCatalogoSelect(), carregarProjetos()]);
  } catch (erro) {
    mostrarMensagem(alertaGaragem, erro.message, 'erro');
  }
});

// DELETE /api/builds/:id
btnExcluirProjeto.addEventListener('click', async () => {
  if (!window.confirm('Excluir este projeto e devolver todas as peças ao estoque?')) return;
  esconderMensagem(alertaGaragem);

  try {
    await requisicao(`/api/builds/${projetoSelecionadoId}`, { method: 'DELETE' });
    projetoSelecionadoId = null;
    painelDetalhe.classList.add('oculto');
    mostrarMensagem(alertaGaragem, 'Projeto excluído e peças devolvidas ao estoque!', 'sucesso');
    await Promise.all([carregarCatalogoSelect(), carregarProjetos()]);
  } catch (erro) {
    mostrarMensagem(alertaGaragem, erro.message, 'erro');
  }
});

// Inicialização: exige login
async function iniciar() {
  usuarioAtual = await carregarSessaoNavbar();
  if (!usuarioAtual) {
    window.location.href = '/login.html';
    return;
  }

  try {
    await Promise.all([carregarCatalogoSelect(), carregarProjetos()]);
  } catch (erro) {
    mostrarMensagem(alertaGaragem, erro.message, 'erro');
  }
}

iniciar();