// Função reutilizável para conversar com a API REST via fetch
async function requisicao(caminho, opcoes = {}) {
  const configuracao = {
    method: opcoes.method || 'GET',
    credentials: 'same-origin', // envia o cookie HttpOnly automaticamente
    headers: {}
  };

  if (opcoes.body !== undefined) {
    configuracao.headers['Content-Type'] = 'application/json';
    configuracao.body = JSON.stringify(opcoes.body);
  }

  const resposta = await fetch(caminho, configuracao);

  // 204 No Content não tem corpo JSON
  if (resposta.status === 204) {
    return null;
  }

  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    const erro = new Error(dados.erro || `Erro inesperado (HTTP ${resposta.status}).`);
    erro.status = resposta.status;
    throw erro;
  }

  return dados;
}

// Formata valores numéricos para Real brasileiro (R$ 4.890,00)
function formatarPreco(valor) {
  return Number(valor).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
  });
}

// Exibe mensagem de erro ou sucesso na tela usando textContent (proteção contra XSS)
function mostrarMensagem(elemento, texto, tipo = 'erro') {
  elemento.textContent = texto;
  elemento.className = `alerta ${tipo === 'sucesso' ? 'alerta-sucesso' : 'alerta-erro'}`;
}

function esconderMensagem(elemento) {
  elemento.textContent = '';
  elemento.className = 'alerta oculto';
}

// Consulta /api/auth/me e monta os botões da barra superior conforme o perfil do usuário
async function carregarSessaoNavbar() {
  const linkGaragem = document.getElementById('nav-garagem');
  const linkAdmin = document.getElementById('nav-admin');
  const areaUsuario = document.getElementById('nav-usuario');

  let usuario = null;
  try {
    usuario = await requisicao('/api/auth/me');
  } catch (erro) {
    // 401 significa apenas que o visitante ainda não fez login
    usuario = null;
  }

  if (linkGaragem) linkGaragem.classList.toggle('oculto', !usuario);
  if (linkAdmin) linkAdmin.classList.toggle('oculto', !usuario || usuario.role !== 'admin');

  if (!areaUsuario) return usuario;
  areaUsuario.replaceChildren();

  if (usuario) {
    const nomeEl = document.createElement('span');
    nomeEl.textContent = usuario.name;
    areaUsuario.appendChild(nomeEl);

    if (usuario.role === 'admin') {
      const selo = document.createElement('span');
      selo.className = 'badge badge-admin';
      selo.textContent = 'Admin';
      areaUsuario.appendChild(selo);
    }

    const btnSair = document.createElement('button');
    btnSair.type = 'button';
    btnSair.className = 'btn btn-secondary btn-sm';
    btnSair.textContent = 'Sair';
    btnSair.addEventListener('click', async () => {
      try {
        await requisicao('/api/auth/logout', { method: 'POST' });
      } finally {
        window.location.href = '/login.html';
      }
    });
    areaUsuario.appendChild(btnSair);
  } else {
    const linkEntrar = document.createElement('a');
    linkEntrar.href = '/login.html';
    linkEntrar.className = 'btn btn-primary btn-sm';
    linkEntrar.textContent = 'Entrar / Cadastrar';
    areaUsuario.appendChild(linkEntrar);
  }

  return usuario;
}