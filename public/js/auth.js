const tabLogin = document.getElementById('tab-login');
const tabCadastro = document.getElementById('tab-cadastro');
const formLogin = document.getElementById('form-login');
const formCadastro = document.getElementById('form-cadastro');
const alertaAuth = document.getElementById('alerta-auth');

function abrirAba(aba) {
  const ehLogin = aba === 'login';
  tabLogin.classList.toggle('ativo', ehLogin);
  tabCadastro.classList.toggle('ativo', !ehLogin);
  tabLogin.setAttribute('aria-selected', String(ehLogin));
  tabCadastro.setAttribute('aria-selected', String(!ehLogin));
  formLogin.classList.toggle('oculto', !ehLogin);
  formCadastro.classList.toggle('oculto', ehLogin);
}

tabLogin.addEventListener('click', () => {
  esconderMensagem(alertaAuth);
  abrirAba('login');
});

tabCadastro.addEventListener('click', () => {
  esconderMensagem(alertaAuth);
  abrirAba('cadastro');
});

formLogin.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  esconderMensagem(alertaAuth);

  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-senha').value;

  try {
    await requisicao('/api/auth/login', {
      method: 'POST',
      body: { email, password }
    });

    // Redireciona para a página inicial (na Etapa 8 também haverá Minha Garagem e Admin)
    window.location.href = '/';
  } catch (erro) {
    mostrarMensagem(alertaAuth, erro.message, 'erro');
  }
});

formCadastro.addEventListener('submit', async (evento) => {
  evento.preventDefault();
  esconderMensagem(alertaAuth);

  const name = document.getElementById('cad-nome').value.trim();
  const email = document.getElementById('cad-email').value.trim();
  const password = document.getElementById('cad-senha').value;

  try {
    await requisicao('/api/auth/register', {
      method: 'POST',
      body: { name, email, password }
    });

    // Preenche o e-mail no login e avisa o usuário
    document.getElementById('login-email').value = email;
    document.getElementById('login-senha').value = '';
    formCadastro.reset();
    abrirAba('login');
    mostrarMensagem(alertaAuth, 'Conta criada com sucesso! Agora faça login.', 'sucesso');
  } catch (erro) {
    mostrarMensagem(alertaAuth, erro.message, 'erro');
  }
});

// Se já estiver logado, mostra a barra atualizada
carregarSessaoNavbar();