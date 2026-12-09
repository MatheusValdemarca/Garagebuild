const alertaAdmin = document.getElementById('alerta-admin');
const conteudoAdmin = document.getElementById('conteudo-admin');
const formNovaPeca = document.getElementById('form-nova-peca');
const listaPecasAdmin = document.getElementById('admin-lista-pecas');
const listaProjetosAdmin = document.getElementById('admin-lista-projetos');

async function carregarPecasAdmin() {
  const pecas = await requisicao('/api/parts');
  listaPecasAdmin.replaceChildren();

  pecas.forEach((peca) => {
    const linha = document.createElement('div');
    linha.className = 'item-row';

    const info = document.createElement('div');
    const titulo = document.createElement('strong');
    titulo.textContent = `${peca.name} `;

    const cat = document.createElement('span');
    cat.className = 'badge';
    cat.textContent = peca.category;
    info.append(titulo, cat);

    const controles = document.createElement('div');
    controles.className = 'actions-row';

    const inputPreco = document.createElement('input');
    inputPreco.type = 'number';
    inputPreco.step = '0.01';
    inputPreco.min = '0.01';
    inputPreco.value = String(peca.price);
    inputPreco.title = 'Preço (R$)';
    inputPreco.style.width = '110px';
    inputPreco.style.padding = '0.35rem';

    const inputEstoque = document.createElement('input');
    inputEstoque.type = 'number';
    inputEstoque.min = '0';
    inputEstoque.value = String(peca.stock);
    inputEstoque.title = 'Estoque';
    inputEstoque.style.width = '75px';
    inputEstoque.style.padding = '0.35rem';

    const btnSalvar = document.createElement('button');
    btnSalvar.type = 'button';
    btnSalvar.className = 'btn btn-secondary btn-sm';
    btnSalvar.textContent = 'Salvar';
    btnSalvar.addEventListener('click', async () => {
      esconderMensagem(alertaAdmin);
      try {
        await requisicao(`/api/parts/${peca.id}`, {
          method: 'PATCH',
          body: {
            price: Number(inputPreco.value),
            stock: Number(inputEstoque.value)
          }
        });
        mostrarMensagem(alertaAdmin, `Peça "${peca.name}" atualizada!`, 'sucesso');
        await carregarPecasAdmin();
      } catch (erro) {
        mostrarMensagem(alertaAdmin, erro.message, 'erro');
      }
    });

    const btnExcluir = document.createElement('button');
    btnExcluir.type = 'button';
    btnExcluir.className = 'btn btn-danger btn-sm';
    btnExcluir.textContent = 'Excluir';
    btnExcluir.addEventListener('click', async () => {
      if (!window.confirm(`Excluir a peça "${peca.name}"?`)) return;
      esconderMensagem(alertaAdmin);
      try {
        await requisicao(`/api/parts/${peca.id}`, { method: 'DELETE' });
        mostrarMensagem(alertaAdmin, `Peça "${peca.name}" excluída.`, 'sucesso');
        await carregarPecasAdmin();
      } catch (erro) {
        mostrarMensagem(alertaAdmin, erro.message, 'erro');
      }
    });

    controles.append(inputPreco, inputEstoque, btnSalvar, btnExcluir);
    linha.append(info, controles);
    listaPecasAdmin.appendChild(linha);
  });
}

async function carregarProjetosAdmin() {
  const projetos = await requisicao('/api/builds');
  listaProjetosAdmin.replaceChildren();

  if (projetos.length === 0) {
    const vazio = document.createElement('p');
    vazio.className = 'muted';
    vazio.textContent = 'Nenhum projeto cadastrado ainda.';
    listaProjetosAdmin.appendChild(vazio);
    return;
  }

  projetos.forEach((projeto) => {
    const linha = document.createElement('div');
    linha.className = 'item-row';

    const info = document.createElement('div');
    const titulo = document.createElement('strong');
    titulo.textContent = `${projeto.car_model} (${projeto.engine})`;

    const sub = document.createElement('p');
    sub.className = 'muted';
    sub.textContent = `Cliente: ${projeto.owner_name} (${projeto.owner_email}) • Orçamento: ${formatarPreco(projeto.total)}`;
    info.append(titulo, sub);

    const controles = document.createElement('div');
    controles.className = 'actions-row';

    const selectStatus = document.createElement('select');
    selectStatus.style.padding = '0.35rem';
    [
      ['planejando', 'Planejando'],
      ['em_montagem', 'Em montagem'],
      ['concluido', 'Concluído']
    ].forEach(([valor, rotulo]) => {
      const opt = document.createElement('option');
      opt.value = valor;
      opt.textContent = rotulo;
      if (projeto.status === valor) opt.selected = true;
      selectStatus.appendChild(opt);
    });

    const btnStatus = document.createElement('button');
    btnStatus.type = 'button';
    btnStatus.className = 'btn btn-primary btn-sm';
    btnStatus.textContent = 'Atualizar status';
    btnStatus.addEventListener('click', async () => {
      esconderMensagem(alertaAdmin);
      try {
        await requisicao(`/api/builds/${projeto.id}/status`, {
          method: 'PATCH',
          body: { status: selectStatus.value }
        });
        mostrarMensagem(alertaAdmin, `Status de "${projeto.car_model}" atualizado!`, 'sucesso');
        await carregarProjetosAdmin();
      } catch (erro) {
        mostrarMensagem(alertaAdmin, erro.message, 'erro');
      }
    });

    controles.append(selectStatus, btnStatus);
    linha.append(info, controles);
    listaProjetosAdmin.appendChild(linha);
  });
}

// POST /api/parts
formNovaPeca.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  esconderMensagem(alertaAdmin);

  const name = document.getElementById('peca-nome').value.trim();
  const category = document.getElementById('peca-categoria').value;
  const price = Number(document.getElementById('peca-preco').value);
  const stock = Number(document.getElementById('peca-estoque').value);

  try {
    await requisicao('/api/parts', {
      method: 'POST',
      body: { name, category, price, stock }
    });
    formNovaPeca.reset();
    document.getElementById('peca-estoque').value = '1';
    mostrarMensagem(alertaAdmin, 'Nova peça cadastrada no catálogo!', 'sucesso');
    await carregarPecasAdmin();
  } catch (erro) {
    mostrarMensagem(alertaAdmin, erro.message, 'erro');
  }
});

// Inicialização: exige login + perfil admin
async function iniciar() {
  const usuario = await carregarSessaoNavbar();
  if (!usuario) {
    window.location.href = '/login.html';
    return;
  }
  if (usuario.role !== 'admin') {
    mostrarMensagem(alertaAdmin, 'Acesso restrito ao administrador da oficina (403).', 'erro');
    return;
  }

  conteudoAdmin.classList.remove('oculto');
  try {
    await Promise.all([carregarPecasAdmin(), carregarProjetosAdmin()]);
  } catch (erro) {
    mostrarMensagem(alertaAdmin, erro.message, 'erro');
  }
}

iniciar();