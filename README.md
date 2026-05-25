# Notification Preferences Service

Единый сервис управления предпочтениями уведомлений — хранит дефолтные настройки, индивидуальные предпочтения пользователей, глобальные политики и quiet hours.

Проект состоит из двух независимых приложений:
- **server/** — backend (API на Express + PostgreSQL)
- **ui/** — frontend (React + Vite)

## Стек

### Server
- **TypeScript** / **Node.js**
- **Express** (REST API)
- **PostgreSQL** (через `pg`)
- **Zod** (валидация запросов)
- **date-fns / date-fns-tz** (работа с датами и таймзонами)
- **Pino** (логирование)
- **Vitest** (тесты)

### UI
- **React** / **TypeScript**
- **Vite** (сборка)

## Быстрый старт (локальная разработка)

```bash
# 1. Запустить PostgreSQL
docker compose up -d postgres

# 2. Server — установка и запуск
cd server
cp .env.example .env  # при необходимости
npm install
npm run db:migrate     # миграции + seed
npm run dev            # API на :3000

# 3. UI — установка и запуск (в другом терминале)
cd ui
npm install
npm run dev            # UI на :5173, проксирует /api на :3000
```

## Запуск через Docker Compose (все сервисы)

```bash
docker compose up --build
```

- API: `http://localhost:3000`
- UI: `http://localhost:5173`

## API

### GET /users/:id/preferences

Получение всех настроек пользователя (дефолты + переопределения + quiet hours + политики).

### POST /users/:id/preferences

Изменение настроек пользователя.

```json
{
  "preferences": [
    { "notificationType": "marketing_email", "channel": "email", "enabled": false }
  ],
  "quietHours": {
    "startTime": "22:00",
    "endTime": "08:00",
    "timezone": "Europe/Berlin"
  }
}
```

### POST /evaluate

Проверка возможности отправки уведомления.

```json
{
  "userId": "user-1",
  "notificationType": "marketing_email",
  "channel": "email",
  "region": "EU",
  "datetime": "2026-05-21T21:30:00Z"
}
```

Ответ:
```json
{ "decision": "deny", "reason": "disabled_by_default" }
```

## Тесты

```bash
cd server

# unit-тесты (17 тестов)
npm test

# typecheck (отдельно, без запуска тестов)
npx tsc --noEmit
```

17 тестов покрывают: дефолты, изменения пользователя, quiet hours, глобальные политики, идемпотентность.

## Архитектура

```
server/
├── src/
│   ├── domain/
│   │   ├── types.ts       # Доменные типы (NotificationType, Channel, Region и т.д.)
│   │   └── service.ts     # Бизнес-логика (проверка уведомлений, обновление настроек)
│   ├── api/
│   │   └── routes.ts      # REST-роуты + Zod-схемы
│   ├── db/
│   │   ├── pool.ts        # Подключение к PostgreSQL
│   │   └── migrate.ts     # Миграции и seed-данные
│   ├── infra/
│   │   └── repository.ts  # Data access layer (PG + InMemory для тестов)
│   ├── app.ts             # Express app factory
│   ├── index.ts           # Точка входа
│   └── logger.ts          # Pino logger
├── tests/
│   └── service.test.ts    # 17 тестов
├── Dockerfile
├── docker-entrypoint.sh
├── .env
├── .env.example
├── package.json
├── tsconfig.json
└── vitest.config.ts

ui/
├── src/
│   ├── App.tsx            # Основной компонент
│   ├── api.ts             # API-клиент
│   └── main.tsx           # Точка входа
├── index.html
├── Dockerfile
├── package.json
├── tsconfig.json
└── vite.config.ts
```

### Правила evaluation (порядок проверки)

1. **Channel mismatch** — тип уведомления привязан к каналу (`marketing_email` → email)
2. **Global policy** — если политика запрещает тип/канал/регион → `deny`
3. **Quiet hours** — для marketing-типов проверяется таймзона пользователя → `deny` если внутри интервала
4. **User preference** — если пользователь явно задал настройку → используется она
5. **Default preference** — если пользователь ничего не задал → применяется дефолт

## Что можно добавить дальше

### Observability (приоритет: высокий)

Текущее логирование — хорошая база, но для production нужна триада: **metrics + structured logs + traces**.

- **Метрики** (Prometheus + Grafana): гистограмма latency `/evaluate`, счётчики decision по type/reason/region, hit ratio кэша, количество active user_preferences. Дашборды для дежурного: p99 latency, errors per route, allow/deny ratio.
- **Distributed tracing** (OpenTelemetry): каждый `evaluate` — спановый контекст. Придёт время, когда `/evaluate` будет вызываться из 5 микросервисов, и без трейсинга дебаг будет невозможен.
- **Healthcheck endpoints**: `/health` (liveness), `/ready` (readiness — проверяет PG connectivity + миграции). Нужны для K8s rolling update и graceful shutdown.

### Infrastructure & Delivery

- **CI/CD**: GitHub Actions — `npx tsc --noEmit && npm test` на каждый PR; docker build + push на merge в main; Helm-чарт для деплоя. Без этого код не дойдёт до production надёжно.
- **Миграции**: вынести SQL из кода в `node-pg-migrate` или аналоги. Нужна возможность отката (`down`) и применения в CI/CD автоматически перед деплоем новой версии.
- **Graceful shutdown**: при SIGTERM — закрыть HTTP-сервер, дождаться завершения активных запросов, закрыть pool PG.
- **Docker multi-stage оптимизация**: разделить dev/production образы. Сейчас dev-образ тащит tsconfig и src/ — в production они не нужны.

### API Maturity

- **API versioning** (`/v1/`): breaking changes неизбежны. Single source of truth для контракта — OpenAPI/Swagger (code-first или генерация из Zod-схем).
- **Единый error schema**: сейчас ошибки валидации и серверные ошибки возвращаются в разных форматах. Унифицировать: `{error: {code, message, details?}}`.
- **Request ID / correlation ID**: на каждый запрос — UUID в заголовке, прокидывается в логи и ответ. Резко упрощает дебаг в production.
- **Idempotency key** для POST: клиент передаёт `Idempotency-Key`, сервер гарантирует deduplication. Сейчас идемпотентность есть на уровне UPSERT в БД, но при повторной отправке запроса с таймаутом клиент не может отличить "применилось" от "не дошло".
- **Rate limiting**: middleware на Express (токен баскет или sliding window) — защита от случайного DDoS.

### Performance & Data

- **Кэш для `/evaluate`**: write-through кэш (Redis или in-process для single-region). Ключ: `evaluate:{userId}:{type}:{channel}:{region}`. Инвалидируется при обновлении preferences / quiet hours / global policies. Паттерн: reads >> writes, и каждый read требует 4 SQL запроса — выигрыш заметный.
- **Пагинация** для `GET /users/:id/preferences`: cursor-based, если у пользователя 50+ типов уведомлений — нужна.
- **Batch evaluation**: `POST /batch-evaluate` — проверить 10–100 уведомлений одним запросом. Для внутренних сервисов, которые отправляют массовые рассылки.

### Тестирование

- **Integration tests**: один тестовый suite с поднятой PostgreSQL (Testcontainers или временная БД в CI). Покрывает миграции + repository layer + реальные SQL-запросы.
- **Contract tests**: проверить, что API-ответы соответствуют OpenAPI spec.
- **Property-based tests**: для `evaluate` — случайные комбинации type/channel/region/datetime, проверка, что правила не пропускают невалидные комбинации.
- **Chaos / resilience**: проверить поведение при отказе PG (пул переполнен, коннект потерян). Сейчас все запросы упадут с ошибкой без fallback.

### Security & Compliance

- **Audit log**: отдельная таблица/stream для изменений preferences — кто и когда менял (пользователь, админ, система). Для GDPR/CCPA compliance.
- **Input validation hardening**: Zod уже есть, но добавить стандартное string escaping в SQL (через параметризованные запросы — уже есть, но убедиться что все пути покрыты).
- **Sensitive data review**: удостовериться, что нигде не логируются payloads с PII (email, phone в userId?).

### Архитектурные решения на будущее

Если сервис становится высоконагруженным:

- **Read replicas**: `evaluate` read-only, может читать из replica. Writes (update preferences) — в primary.
- **Event-driven инвалидация кэша**: при обновлении настроек — публиковать событие в Kafka/RabbitMQ/SQS, consumer инвалидирует кэш. Позволяет иметь несколько инстансов сервиса без проблем согласованности.
- **gRPC для internal API**: `/evaluate` вызывается другими сервисами десятки тысяч раз в секунду — gRPC с protobuf даст лучшую производительность и строгий контракт. REST/JSON оставить для клиентского API.

### Что НЕ нужно делать прямо сейчас

- GraphQL — избыточен для 3 ручек. Добавить, когда появится несколько клиентов с разными потребностями в данных и/или потребность в subscriptions. Сейчас добавит complexity без выгоды.
- Full-text search, event sourcing, CQRS — неоправданно для этого объёма данных. 4 таблицы, простые CRUD + один read-only evaluate.
- Kubernetes без необходимости — если сервис один и трафик < 1000 rps, достаточно одного инстанса с healthcheck. K8s добавить когда появится 3+ микросервиса и потребность в orchestration.
