// Carrega as variáveis do arquivo .env para process.env
require('dotenv').config();

const express = require('express');
const cookieParser = require('cookie-parser');
const fs = require('fs');
const https = require('https');
const path = require('path');
const db = require('./database/db'); // abre o banco e cria/popula as tabelas
const authRoutes = require('./src/routes/auth');
const partsRoutes = require('./src/routes/parts');
const buildsRoutes = require('./src/routes/builds');
const { rotaNaoEncontrada, tratadorDeErros } = require('./src/middlewares/errorHandler');

// Sem JWT_SECRET não dá para assinar tokens: melhor parar logo
if (!process.env.JWT_SECRET) {
  console.error('Defina JWT_SECRET no arquivo .env antes de iniciar o servidor.');
  process.exit(1);
}

const app = express();
// Permite reconhecer HTTPS quando a aplicação roda atrás de proxy (ex.: Render)
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3000;

// Permite ler JSON e limita o tamanho do corpo para impedir payloads gigantes (413)
app.use(express.json({ limit: '50kb' }));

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

// Catálogo de peças e projetos (builds)
app.use('/api/parts', partsRoutes);
app.use('/api/builds', buildsRoutes);

// Estes dois SEMPRE por último: 404 para rotas /api inexistentes e o tratador global de erros
app.use('/api', rotaNaoEncontrada);
app.use(tratadorDeErros);

const caminhoChave = path.join(__dirname, 'certs', 'localhost-key.pem');
const caminhoCertificado = path.join(__dirname, 'certs', 'localhost.pem');
const usarHttpsLocal =
  process.env.DISABLE_HTTPS !== 'true' &&
  fs.existsSync(caminhoChave) &&
  fs.existsSync(caminhoCertificado);

if (usarHttpsLocal) {
  const opcoesTls = {
    key: fs.readFileSync(caminhoChave),
    cert: fs.readFileSync(caminhoCertificado)
  };

  https.createServer(opcoesTls, app).listen(PORT, () => {
    console.log(`GarageBuild rodando com HTTPS em https://localhost:${PORT}`);
  });
} else {
  app.listen(PORT, () => {
    console.log(`GarageBuild rodando em http://localhost:${PORT}`);
  });
}