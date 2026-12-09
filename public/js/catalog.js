const listaPecas = document.getElementById('lista-pecas');
const alertaCatalogo = document.getElementById('alerta-catalogo');
const botoesFiltro = document.querySelectorAll('.filter-btn');

// Cria um card de peça usando createElement e textContent (nunca innerHTML com dados da API)
function criarCardPeca(peca) {
  const card = document.createElement('article');
  card.className = 'card';

  const topo = document.createElement('div');
  topo.className = 'card-top';

  const categoria = document.createElement('span');
  categoria.className = 'badge';
  categoria.textContent = peca.category;

  const estoque = document.createElement('span');
  if (peca.stock === 0) {
    estoque.className = 'badge badge-danger';
    estoque.textContent = 'Esgotado';
  } else if (peca.stock === 1) {
    estoque.className = 'badge badge-warn';
    estoque.textContent = '1 unidade restante';
  } else {
    estoque.className = 'badge badge-ok';
    estoque.textContent = `${peca.stock} em estoque`;
  }

  topo.append(categoria, estoque);

  const titulo = document.createElement('h2');
  titulo.textContent = peca.name;

  const preco = document.createElement('p');
  preco.className = 'price';
  preco.textContent = formatarPreco(peca.price);

  card.append(topo, titulo, preco);
  return card;
}

async function carregarPecas(categoria = '') {
  esconderMensagem(alertaCatalogo);
  listaPecas.replaceChildren();

  const carregando = document.createElement('p');
  carregando.className = 'muted';
  carregando.textContent = 'Carregando peças...';
  listaPecas.appendChild(carregando);

  try {
    // encodeURIComponent garante que acentos como "Injeção" e "Suspensão" cheguem intactos na URL
    const url = categoria
      ? `/api/parts?category=${encodeURIComponent(categoria)}`
      : '/api/parts';

    const pecas = await requisicao(url);
    listaPecas.replaceChildren();

    if (pecas.length === 0) {
      const vazio = document.createElement('p');
      vazio.className = 'muted';
      vazio.textContent = 'Nenhuma peça encontrada nessa categoria.';
      listaPecas.appendChild(vazio);
      return;
    }

    pecas.forEach((peca) => {
      listaPecas.appendChild(criarCardPeca(peca));
    });
  } catch (erro) {
    listaPecas.replaceChildren();
    mostrarMensagem(alertaCatalogo, erro.message, 'erro');
  }
}

botoesFiltro.forEach((botao) => {
  botao.addEventListener('click', () => {
    botoesFiltro.forEach((b) => b.classList.remove('ativo'));
    botao.classList.add('ativo');
    carregarPecas(botao.dataset.category);
  });
});

// Inicialização da página
carregarSessaoNavbar();
carregarPecas();