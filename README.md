# GarageBuild — Oficina de Preparação Automotiva

Aplicação web full stack (API REST + frontend em HTML/CSS/JavaScript puro) desenvolvida para a disciplina de **Desenvolvimento Web 1**. O sistema permite consultar o catálogo de peças de performance em tempo real, cadastrar projetos automotivos (*builds*), reservar e devolver peças com controle transacional de estoque e administrar o catálogo e o andamento das montagens.

- **Aplicação publicada (HTTPS):** https://garagebuild.onrender.com
- **Repositório:** https://github.com/MatheusValdemarca/Garagebuild

> **Observação sobre o plano gratuito do Render:** a instância gratuita entra em hibernação após 15 minutos de inatividade; o primeiro acesso após hibernar pode levar cerca de 30–50 segundos para acordar o servidor, recriando automaticamente o banco SQLite com os dados de exemplo.

---

## Tecnologias Utilizadas

- **Backend:** Node.js (CommonJS) e Express 5
- **Banco de Dados:** SQLite (`better-sqlite3`) com SQL puro, chaves estrangeiras (`PRAGMA foreign_keys = ON`), restrições `CHECK`/`UNIQUE` e transações atômicas (`db.transaction`)
- **Autenticação e Segurança:** `bcrypt` (hash de senhas), `jsonwebtoken` (JWT HS256 em cookie `HttpOnly`, `SameSite=Lax` e `Secure` em HTTPS), `cookie-parser`, `dotenv` e limite de payload JSON (`50kb`)
- **Frontend:** HTML5 semântico, CSS3 responsivo e JavaScript puro (Vanilla JS) consumindo a API via `fetch` e manipulando o DOM com `textContent` (proteção contra XSS)
- **Qualidade e Infraestrutura:** Testes automatizados de integração com `node:test`, HTTPS local via `mkcert`, Docker (`Dockerfile` + `docker-compose.yml`) e deploy público com HTTPS no Render

---

## Arquitetura do Projeto

```text
Garagebuild/
├── database/
│   ├── db.js               # Conexão SQLite, criação automática de tabelas e seed inicial
│   ├── schema.sql          # Definição relacional das tabelas e constraints
│   └── seed.sql            # Dados iniciais (admin, cliente, 18 peças e 8 projetos)
├── public/
│   ├── index.html          # Catálogo público de peças com filtro por categoria
│   ├── login.html          # Tela de login e cadastro de clientes
│   ├── garage.html         # "Minha Garagem": CRUD de projetos e reserva/devolução de peças
│   ├── admin.html          # Painel do administrador (CRUD de peças e status de projetos)
│   ├── css/style.css       # Estilização responsiva
│   └── js/
│       ├── api.js          # Wrapper de fetch, formatação, alertas e sessão na navbar
│       ├── catalog.js      # Lógica do catálogo
│       ├── auth.js         # Lógica de login e cadastro
│       ├── garage.js       # Lógica da garagem do cliente
│       └── admin.js        # Lógica do painel administrativo
├── src/
│   ├── validacao.js        # Funções compartilhadas de validação de texto e IDs
│   ├── middlewares/
│   │   ├── auth.js         # Middlewares autenticar (401) e apenasAdmin (403)
│   │   └── errorHandler.js # Tratamento de rota inexistente (404), JSON inválido (400), payload grande (413) e erro interno (500)
│   └── routes/
│       ├── auth.js         # /api/auth (register, login, logout, me)
│       ├── parts.js        # /api/parts (CRUD do catálogo de peças)
│       └── builds.js       # /api/builds (CRUD de projetos + reserva/devolução com transação)
├── tests/
│   └── api.test.js         # Suíte de testes automatizados de integração (node --test)
├── server.js               # Ponto de entrada Express (suporte a HTTP e HTTPS local)
├── Dockerfile              # Build da imagem Docker (Node 22)
├── docker-compose.yml      # Orquestração local com volume persistente para o SQLite
├── .env.example            # Modelo de variáveis de ambiente
└── package.json
```

---

## Modelo de Dados

O banco SQLite é criado e populado automaticamente na primeira execução a partir de `database/schema.sql` e `database/seed.sql`:

- **`users`**: `id`, `name`, `email` (`UNIQUE`), `password_hash`, `role` (`cliente` ou `admin`), `created_at`
- **`parts`**: `id`, `name`, `category` (`Motor`, `Turbo`, `Injeção`, `Suspensão`, `Freios`), `price` (`> 0`), `stock` (`>= 0`), `created_at`
- **`builds`**: `id`, `user_id` (FK → `users.id` `ON DELETE CASCADE`), `car_model`, `engine`, `goal`, `status` (`planejando`, `em_montagem`, `concluido`), `created_at`
- **`build_parts`**: tabela associativa N:N entre `builds` e `parts` com `quantity` (`> 0`), `UNIQUE(build_id, part_id)`, `ON DELETE CASCADE` para o projeto e `ON DELETE RESTRICT` para a peça (impedindo excluir peças em uso)

---

## Contas de Teste (Seed Inicial)

| Perfil | E-mail | Senha | Permissões |
|---|---|---|---|
| **Admin** (Dono da Oficina) | `admin@garagebuild.com` | `admin123` | Cadastrar/editar/excluir peças, visualizar todos os projetos e alterar status |
| **Cliente** | `cliente@garagebuild.com` | `cliente123` | Gerenciar seus próprios projetos e reservar/devolver peças do estoque |

---

## Documentação da API REST

### Saúde da Aplicação
| Método | Rota | Acesso | Descrição | Códigos HTTP |
|---|---|---|---|---|
| `GET` | `/api/health` | Público | Verifica status da API e contagem de registros no banco | `200` |

### Autenticação (`/api/auth`)
| Método | Rota | Acesso | Descrição | Códigos HTTP |
|---|---|---|---|---|
| `POST` | `/api/auth/register` | Público | Cadastra novo usuário sempre com perfil `cliente` | `201`, `400`, `409`, `413` |
| `POST` | `/api/auth/login` | Público | Valida credenciais e grava JWT em cookie `HttpOnly` | `200`, `400`, `401` |
| `POST` | `/api/auth/logout` | Público | Remove o cookie de sessão | `200` |
| `GET` | `/api/auth/me` | Logado | Retorna os dados do usuário autenticado | `200`, `401` |

### Catálogo de Peças (`/api/parts`)
| Método | Rota | Acesso | Descrição | Códigos HTTP |
|---|---|---|---|---|
| `GET` | `/api/parts` | Público | Lista peças (aceita filtro opcional `?category=Turbo`) | `200`, `400` |
| `GET` | `/api/parts/:id` | Público | Retorna os detalhes de uma peça | `200`, `400`, `404` |
| `POST` | `/api/parts` | Admin | Cadastra nova peça no catálogo | `201`, `400`, `401`, `403` |
| `PATCH` | `/api/parts/:id` | Admin | Atualiza parcialmente nome, categoria, preço e/ou estoque | `200`, `400`, `401`, `403`, `404` |
| `DELETE` | `/api/parts/:id` | Admin | Remove peça (retorna `409` se estiver reservada em algum projeto) | `204`, `400`, `401`, `403`, `404`, `409` |

### Projetos e Reservas (`/api/builds`)
| Método | Rota | Acesso | Descrição | Códigos HTTP |
|---|---|---|---|---|
| `GET` | `/api/builds` | Logado | Lista projetos (cliente vê os seus; admin vê todos; aceita `?status=...`) | `200`, `400`, `401` |
| `GET` | `/api/builds/:id` | Dono ou Admin | Retorna o projeto com lista de peças reservadas, subtotais e orçamento total | `200`, `400`, `401`, `403`, `404` |
| `POST` | `/api/builds` | Logado | Cria novo projeto vinculado ao `req.user.id` com status inicial `planejando` | `201`, `400`, `401` |
| `PUT` | `/api/builds/:id` | Dono | Substitui os dados editáveis do projeto (`car_model`, `engine`, `goal`) | `200`, `400`, `401`, `403`, `404` |
| `PATCH` | `/api/builds/:id/status` | Admin | Atualiza apenas o status (`planejando`, `em_montagem`, `concluido`) | `200`, `400`, `401`, `403`, `404` |
| `DELETE` | `/api/builds/:id` | Dono | Exclui o projeto e devolve todas as peças reservadas ao estoque em transação | `204`, `400`, `401`, `403`, `404` |
| `POST` | `/api/builds/:id/parts` | Dono | Reserva peça e desconta estoque em transação (`409` se estoque insuficiente) | `201`, `400`, `401`, `403`, `404`, `409` |
| `DELETE` | `/api/builds/:id/parts/:partId` | Dono | Remove peça do projeto e devolve a quantidade ao estoque em transação | `204`, `400`, `401`, `403`, `404` |

---

## Segurança e Validações Implementadas

- **Senhas seguras:** armazenamento exclusivo de hash `bcrypt` (custo 10); senhas nunca retornam nas respostas da API.
- **Sessão JWT em cookie protegido:** token assinado com `HS256` em cookie `HttpOnly`, `SameSite=Lax` e `Secure` automático quando trafegado via HTTPS (com `app.set('trust proxy', 1)` para produção).
- **Controle de acesso (RBAC + ownership):** cadastro força `role = 'cliente'`; rotas administrativas exigem `apenasAdmin` (`403`); edição/exclusão/reservas de projetos exigem `apenasDono` (`403`).
- **Prevenção contra SQL Injection:** todas as consultas usam *prepared statements* parametrizados (`?`).
- **Prevenção contra XSS:** o frontend renderiza dados dinâmicos exclusivamente com `textContent` e `document.createElement`, sem uso de `innerHTML` com conteúdo do usuário.
- **Validação de entrada e limites:** checagem rigorosa de tipos, faixas numéricas e tamanhos máximos no servidor (`src/validacao.js`, `auth.js`, `parts.js`, `builds.js`), além de limite global de `50kb` no corpo JSON (`413 Payload Too Large`).
- **Integridade transacional:** operações de reserva, devolução de peça e exclusão de projeto executam dentro de `db.transaction` no SQLite, garantindo consistência de estoque (tudo ou nada).

---

## Decisões Técnicas

- **SQLite com `better-sqlite3`:** não precisa instalar servidor de banco, o banco é um arquivo e o SQL é puro. A API síncrona simplifica as transações. Limitação: no plano gratuito do Render o disco é temporário, então o banco volta ao seed ao reiniciar.
- **JWT em cookie `HttpOnly`:** o JavaScript da página não consegue ler o token, o que reduz o risco de roubo por XSS. `SameSite=Lax` ajuda contra CSRF e `Secure` exige HTTPS em produção.
- **Validação em três camadas:** o HTML ajuda o usuário (`required`, `maxlength`), o servidor aplica a regra de verdade (`400`) e o banco tem `CHECK`/`UNIQUE` como última barreira.
- **Transações no estoque:** reservar, devolver e excluir projeto alteram duas tabelas. O `db.transaction` garante "tudo ou nada".
- **`409 Conflict`:** usado quando o pedido é válido, mas conflita com o estado atual (estoque insuficiente ou peça reservada que não pode ser apagada).
- **Permissões:** o admin gerencia o catálogo e o status, mas não edita nem exclui projetos de clientes (`apenasDono`).
- **Frontend sem framework:** HTML, CSS e JavaScript puro com `fetch`, conforme o nível da disciplina.

## Como Executar Localmente

### Pré-requisitos
- Node.js 22+ e npm

### 1. Instalar dependências e configurar ambiente
```bash
git clone https://github.com/MatheusValdemarca/Garagebuild.git
cd Garagebuild
npm install
cp .env.example .env
```
Edite o arquivo `.env` e defina uma chave secreta forte em `JWT_SECRET`.

### 2. Executar a aplicação
```bash
# Modo desenvolvimento (reinicia ao salvar)
npm run dev

# Modo produção
npm start
```
Acesse `http://localhost:3000`.

### 3. Executar com HTTPS local (`mkcert`)
Para rodar localmente com certificado TLS confiável no navegador:
```bash
mkcert -install
mkdir -p certs
mkcert -key-file certs/localhost-key.pem -cert-file certs/localhost.pem localhost 127.0.0.1
npm run dev
```
Quando os arquivos em `certs/` existem (ignorados pelo `.gitignore`), o `server.js` sobe automaticamente em **`https://localhost:3000`** com o cookie `Secure` ativado.

---

## Executar com Docker

```bash
docker compose up --build
```
A aplicação ficará disponível em `http://localhost:3000` com o arquivo SQLite persistido no volume Docker `garagebuild_data` (`/app/data/garagebuild.db`).

---

## Testes Automatizados

O projeto possui uma suíte de testes de integração usando o executor nativo do Node.js (`node:test`), rodando em porta e banco temporário isolados (`tests/garagebuild.test.db`, removido automaticamente ao final):

```bash
npm test
```

A suíte valida automaticamente: health check, listagem e filtros de peças, cadastro/login/cookie `HttpOnly`, limites de texto (`400` e `413`), autenticação (`401`), autorização (`403`), rota inexistente (`404`), fluxo completo de projetos e transações de estoque com conflito (`409`).