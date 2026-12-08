// Carrega as variáveis do arquivo .env para process.env
require('dotenv').config();

const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');
const db = require('./database/db'); // abre o banco e cria/popula as tabelas
const authRoutes = require('./src/routes/auth');
const { rotaNaoEncontrada, tratadorDeErros } = require('./src/middlewares/errorHandler');

// Sem JWT_SECRET não dá para assinar tokens: melhor parar logo
if (!process.env.JWT_SECRET) {
  console.error('Defina JWT_SECRET no arquivo .env antes de iniciar o servidor.');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 3000;

// Permite que o servidor entenda JSON enviado no corpo das requisições
app.use(express.json());

// Permite ler os cookies da requisição em req.cookies
app.use(cookieParser());

// Serve os arquivos da pasta public/ (HTML, CSS, JS do frontend)
app.use(express.static(path.join(__dirname, 'public')));

// Rota de verificação (health check): confirma que a API e o banco estão no ar
app.get('/api/health', (req, res) => {
  const { total: usuarios } = db.prepare('SELECT COUNT(*) AS total FROM users').get();
  const { total: pecas } = db.prepare('SELECT COUNT(*) AS total FROM parts').get();

  res.status(200).json({
    status: 'ok',
    app: 'GarageBuild',
    banco: { usuarios, pecas },
    timestamp: new Date().toISOString()
  });
});

// Rotas de autenticação
app.use('/api/auth', authRoutes);

// ROTAS TEMPORÁRIAS DE TESTE (apague esta linha e o arquivo src/routes/teste.js depois de testar)
app.use('/api/teste', require('./src/routes/teste'));

// Estes dois SEMPRE por último: 404 para rotas /api inexistentes e o tratador global de erros
app.use('/api', rotaNaoEncontrada);
app.use(tratadorDeErros);

app.listen(PORT, () => {
  console.log(`GarageBuild rodando em http://localhost:${PORT}`);
});