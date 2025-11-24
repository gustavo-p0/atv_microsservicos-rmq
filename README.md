# Sistema de Listas de Compras - Microsserviços

Sistema distribuído para gerenciamento de listas de compras utilizando arquitetura de microsserviços com TypeScript.

## 🏗️ Arquitetura

- **User Service** (porta 3001) - Gerenciamento de usuários e autenticação JWT
- **Item Service** (porta 3002) - Catálogo de itens/produtos com 25+ itens
- **List Service** (porta 3003) - Gerenciamento de listas de compras
- **API Gateway** (porta 3000) - Ponto único de entrada com roteamento
- **RabbitMQ** (porta 5672) - Mensageria assíncrona para eventos de checkout
- **Workers** - Processamento em background (Notification e Analytics)

## 🚀 Como Executar

### 1. Instalar RabbitMQ

**macOS (Homebrew):**

```bash
brew install rabbitmq
brew services start rabbitmq
```

**Docker:**

```bash
docker run -d --name rabbitmq -p 5672:5672 -p 15672:15672 rabbitmq:3-management
```

**Linux (Ubuntu/Debian):**

```bash
sudo apt-get install rabbitmq-server
sudo systemctl start rabbitmq-server
```

Acesse o Management UI em: http://localhost:15672 (usuário: `guest`, senha: `guest`)

### 2. Configurar variáveis de ambiente

```bash
# Copiar arquivo de exemplo
cp .env.example .env

# Editar .env se necessário (padrão: amqp://localhost:5672)
```

### 3. Instalar dependências

```bash
npm run install:all
```

### 4. Executar todos os serviços

```bash
npm start
```

### 5. Executar workers (em terminais separados)

```bash
# Terminal para Notification Worker
npm run start:notification

# Terminal para Analytics Worker
npm run start:analytics

# Ou executar ambos juntos
npm run start:workers
```

### 6. Em outro terminal, executar demonstração

```bash
npm run demo
```

## 📋 Execução Manual (Desenvolvimento)

```bash
# Terminal 1 - User Service
cd services/user-service && npm start

# Terminal 2 - Item Service
cd services/item-service && npm start

# Terminal 3 - List Service
cd services/list-service && npm start

# Terminal 4 - API Gateway
cd api-gateway && npm start

# Terminal 5 - Cliente Demo
node client-demo.js
```

## 🔍 Testes com cURL

```bash
# Health Check
curl http://localhost:3000/health

# Service Registry
curl http://localhost:3000/registry

# Registrar usuário
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "username": "testuser",
    "password": "123456",
    "firstName": "Test",
    "lastName": "User"
  }'

# Listar itens
curl http://localhost:3000/api/items

# Buscar itens
curl "http://localhost:3000/api/search?q=arroz"
```

## 📊 Endpoints Principais

### User Service

- `POST /api/auth/register` - Cadastro de usuário
- `POST /api/auth/login` - Login
- `GET /api/users/:id` - Buscar usuário

### Item Service

- `GET /api/items` - Listar itens
- `GET /api/items/:id` - Buscar item específico
- `GET /api/items/categories` - Listar categorias
- `GET /api/search?q=termo` - Buscar itens

### List Service

- `POST /api/lists` - Criar lista
- `GET /api/lists` - Listar listas do usuário
- `POST /api/lists/:id/items` - Adicionar item à lista
- `GET /api/lists/:id/summary` - Resumo da lista
- `POST /api/lists/:id/checkout` - Finalizar lista (publica evento no RabbitMQ)

### API Gateway

- `GET /api/dashboard` - Dashboard agregado
- `GET /health` - Status de todos os serviços
- `GET /registry` - Lista de serviços registrados

## 🛠️ Tecnologias

- **Node.js** + **TypeScript**
- **Express.js** para APIs REST
- **JSON NoSQL** - Bancos baseados em arquivos
- **JWT** para autenticação
- **RabbitMQ** para mensageria assíncrona
- **Service Discovery** via arquivo compartilhado
- **Circuit Breaker** para resiliência

## 📁 Estrutura do Projeto

```
lista-compras-microservices/
├── package.json
├── tsconfig.json
├── client-demo.js
├── shared/
│   ├── JsonDatabase.ts
│   ├── serviceRegistry.ts
│   └── rabbitmq.ts
├── services/
│   ├── user-service/
│   ├── item-service/
│   └── list-service/
├── workers/
│   ├── notification-worker.ts
│   └── analytics-worker.ts
└── api-gateway/
```

## 🎯 Funcionalidades Demonstradas

- ✅ Registro e login de usuário
- ✅ Catálogo de itens com 25+ produtos
- ✅ Criação e gerenciamento de listas
- ✅ Adição de itens às listas
- ✅ Busca de itens no catálogo
- ✅ Dashboard agregado
- ✅ Health checks automáticos
- ✅ Service Discovery
- ✅ Circuit Breaker
- ✅ Autenticação JWT distribuída
- ✅ Mensageria assíncrona com RabbitMQ
- ✅ Checkout de listas com processamento em background
- ✅ Workers para notificações e analytics

## 🐰 Mensageria com RabbitMQ

### Configuração

O sistema usa RabbitMQ para processamento assíncrono de eventos. Quando uma lista é finalizada (`POST /api/lists/:id/checkout`):

1. **Producer (List Service)**: Publica mensagem no exchange `shopping_events` com routing key `list.checkout.completed`
2. **Consumer A (Notification Worker)**: Escuta eventos e loga mensagem de notificação
3. **Consumer B (Analytics Worker)**: Escuta eventos e calcula estatísticas

### Exchange e Filas

- **Exchange**: `shopping_events` (tipo: topic, durable: true)
- **Routing Key**: `list.checkout.completed`
- **Filas**:
  - `notification_queue` - vinculada ao pattern `list.checkout.#`
  - `analytics_queue` - vinculada ao pattern `list.checkout.#`

### Testando o Checkout

```bash
# 1. Fazer login e obter token
TOKEN=$(curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"identifier": "test@example.com", "password": "123456"}' \
  | jq -r '.data.token')

# 2. Criar uma lista
LIST_ID=$(curl -X POST http://localhost:3000/api/lists \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{"name": "Lista de Teste"}' \
  | jq -r '.data.id')

# 3. Adicionar itens e marcar como comprados (se necessário)

# 4. Fazer checkout (publica evento no RabbitMQ)
curl -X POST http://localhost:3000/api/lists/$LIST_ID/checkout \
  -H "Authorization: Bearer $TOKEN"

# Verificar logs dos workers para ver as mensagens processadas
```

## 🔧 Troubleshooting

Se algum serviço não estiver funcionando:

1. Verifique se todas as portas estão livres
2. Execute `npm run install:all` para instalar dependências
3. Verifique se o RabbitMQ está rodando: `rabbitmqctl status` ou acesse http://localhost:15672
4. Verifique os logs de cada serviço
5. Teste a saúde: `curl http://localhost:3000/health`

### Variáveis de Ambiente

Crie um arquivo `.env` na raiz do projeto (copie de `.env.example`):

- `RABBITMQ_URL` - URL de conexão do RabbitMQ (padrão: `amqp://localhost:5672`)

Exemplo:

```bash
RABBITMQ_URL=amqp://localhost:5672
```

Para ambientes diferentes (Docker, produção, etc.), ajuste a URL conforme necessário:

```bash
# Docker
RABBITMQ_URL=amqp://rabbitmq:5672

# Produção com credenciais
RABBITMQ_URL=amqp://user:password@rabbitmq.example.com:5672
```
