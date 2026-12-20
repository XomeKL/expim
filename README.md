# EXPIM · Финансы и склад

Прототип внутренней системы управленческой аналитики для e-commerce (Ozon и Wildberries).  
**Автор:** Александр Чупрун · [Живое демо (данные задания)](https://expim.lidai.ru:8443/?data=task) · [Синтетический набор (3 мес.)](https://expim.lidai.ru:8443/?data=demo) · [Healthcheck](https://expim.lidai.ru:8443/health)

[![Проверки EXPIM](https://github.com/XomeKL/expim/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/XomeKL/expim/actions/workflows/ci.yml)

[Прототип первого часа](https://github.com/XomeKL/expim/tree/300be5b) включает базовый отчёт, расчёт FIFO, три теста и ответы на вопросы. После часа добавлены React-интерфейс, интерактивный тур, предпросмотр, локальный MCP и публичное демо. [История разработки](docs/history.md).

![Финансы и склад — исходная неделя, прибыль и распределение выручки](docs/dashboard.png)

## Задание №2 · Работающий прототип

### Быстрый обзор

| Что есть | Где посмотреть |
|---|---|
| **Живое демо** (изолированные сессии по cookie `expim_sid`, HTTPS) | [expim.lidai.ru:8443/?data=task](https://expim.lidai.ru:8443/?data=task) |
| **Сравнение периодов** (синтетические данные за 3 месяца) | [expim.lidai.ru:8443/?data=demo](https://expim.lidai.ru:8443/?data=demo) |
| **Проверка расчёта за 5 шагов** | Кнопка **«Деморежим»** в шапке (работает на копии 6 операций, не меняет журнал) |
| **MCP для ИИ-ассистентов** | Кнопка **«MCP для ИИ»** в боковом меню (шаблоны JSON и TOML и список 4 read-only инструментов) |
| **Автотесты, типы и сборка** | `npm run verify` (`tsc --noEmit`, `vite build`, проверка ссылок и имён файлов) |
| **CI/CD** | [EXPIM checks](.github/workflows/ci.yml) (verify → Docker → GHCR → smoke-test digest) и [EXPIM deploy](.github/workflows/deploy.yml) (выкатка по digest, очистка старых образов кроме текущего и предыдущего, автооткат) |

---

## Почему прибыль изменилась, хотя выручка осталась прежней?

1. Откройте продажу **Ozon от 5 декабря**. Две единицы товара А списаны из разных партий: `800 + 1 000 = 1 800 ₽`. После расходов `550 ₽` остаётся `650 ₽` прибыли.
2. Добавьте пропущенное поступление товара А от **02.12.2026** (2 шт. × `700 ₽`). Обе площадки расходуют общий склад — себестоимость продаж на Ozon и WB снижается на `300 ₽` каждая.
3. Выручка осталась **`6 900 ₽`**, а прибыль выросла с **`1 610 ₽`** до **`2 210 ₽`**. Стоимость остатков — **`4 800 ₽`**. Баланс закупок: `8 200 = 3 400 + 4 800 ₽`.
4. Попробуйте продать 2 шт. А от **4 декабря** — на эту дату товара хватает, но 6 декабря возникнет дефицит. Предпросмотр покажет ошибку **до записи**, а сервер дополнительно откатит транзакцию при попытке сохранить.

---

## Локальный запуск

### Расширенная версия (React + TypeScript + SQLite)

Нужен **Node.js 24 или 26** со встроенным `node:sqlite`.

```sh
npm ci
npm run verify   # тесты, проверка ссылок, tsc --noEmit, vite build
npm start        # http://127.0.0.1:3144/?data=task и ?data=demo
```

Для разработки: `npm run dev`. Наборы `task` и `demo` хранятся раздельно (`react-task.sqlite`, `react-demo.sqlite`). Публичное демо использует временные сессии. Cookie expim_sid действует 24 часа. При превышении 100 сессий вытесняется самая давно неактивная. Лимит в 500 операций действует на каждый набор отдельно. При перезапуске контейнера журналы посетителей удаляются. Обновление страницы в активной сессии сохраняет записи.

Для запуска расширения из ZIP без Git после `npm ci` выполните `npm test`, `npm run build` и `npm start`.

### Локальный MCP-сервер (read-only stdio)

```sh
node mcp.mjs                                    # исходные 6 операций в памяти
node mcp.mjs --database ./react-task.sqlite     # существующий файл SQLite (read-only)
```

Инструменты: `get_report`, `list_operations`, `explain_sale`, `preview_operation`. Поддерживаются фильтры, пагинация и предпросмотр без записи в БД. Подробности: [контракт MCP](docs/specs/013-mcp-local.md) и [ADR 0013](docs/adr/0013-mcp-local.md). Удалённый HTTP/SSE-транспорт с авторизацией запланирован отдельным этапом.

После установки зависимостей выберите формат конфигурации клиента. Замените путь к файлу на абсолютный путь в вашей копии. При необходимости укажите полный путь к Node.js. Сессия на публичном сайте с локальным MCP не связана.

```json
{"mcpServers":{"expim":{"command":"node","args":["/path/to/expim/mcp.mjs"]}}}
```

```toml
[mcp_servers.expim]
command = "node"
args = ["/path/to/expim/mcp.mjs"]
```

Попросите ассистента объяснить продажу №4 или оценить поступление двух единиц А по 700 ₽ от 2 декабря. Аргументы инструмента `preview_operation` для второго запроса выглядят так.

```json
{"operation":{"type":"receipt","day":"2026-12-02","sku":"А","qty":2,"price":700}}
```

Для продажи укажите `type` равным `sale` и `market` равным `Ozon` или `WB`. Цена указана за штуку, расходы fee, shipping и ads — за всю операцию в рублях. Пропущенные расходы равны нулю. Проверка протокола запускается командой `node --test mcp.test.mjs`.

### Прототип первого часа без npm-зависимостей

Из Git-копии создайте отдельную папку со [снимком 300be5b](https://github.com/XomeKL/expim/tree/300be5b). Понадобится Node.js 24 или 26.

```sh
git worktree add --detach ../expim-first-hour 300be5b
cd ../expim-first-hour
node --test ledger.test.mjs
node server.mjs  # http://127.0.0.1:3141
```

В архиве первого часа начните с команды запуска тестов в распакованной папке.

## Задание №1 · Архитектура и структура данных

```mermaid
flowchart LR
  UI[Веб-интерфейс] --> API[API приложения]
  MP[Ozon и WB] --> Import[Адаптеры и сверка]
  Import --> Journal[Журнал операций]
  API --> Journal
  Journal --> FIFO[Списание партий FIFO]
  FIFO --> Reports[Витрины отчётов]
  Reports --> API
  Journal --> Outbox[Transactional Outbox]
  Outbox --> Planning[Планирование закупок]
  Reports --> MCP[MCP read-only]
```

**Выбор архитектуры:** модульный монолит и PostgreSQL на целевом этапе. Учёт и списания требуют общей транзакции; у внешних адаптеров (Ozon/WB) свои расписания и лимиты; новые модули подписываются на события через `transactional outbox` и читают версионированные витрины, не ломая ядро склада.

### Текущая таблица и SQL-запрос (прототип)

Фактическая таблица `events` и реальный агрегатный SQL-запрос `SUMMARY_SQL` находятся в [ledger.mjs](ledger.mjs) (эндпоинт `GET /api/{task,demo}/summary`). Распределение по партиям FIFO и предпросмотр выполняются в коде [shared/finance.ts](shared/finance.ts).

```sql
SELECT sku, market, COUNT(*) AS ops, SUM(qty) AS qty,
  SUM(qty * price) AS revenue, SUM(fee + shipping + ads) AS expenses
FROM events
WHERE market <> ''
GROUP BY sku, market
ORDER BY sku, market;
```

### Целевая модель данных (PostgreSQL)

```mermaid
erDiagram
 PRODUCT ||--o{ LISTING : maps
 IMPORT_EVENT ||--o{ IMPORT_REVISION : revisions
 IMPORT_REVISION ||--o{ LOT : creates
 IMPORT_REVISION ||--o{ SALE : creates
 PRODUCT ||--o{ LOT : received
 LISTING ||--o{ SALE : sold
 LOT ||--o{ ALLOCATION : supplies
 SALE ||--|{ ALLOCATION : consumes
 SALE ||--o{ CHARGE : incurs
 SALE ||--o{ REFUND : reverses
 PRODUCT { int id PK }
 IMPORT_EVENT {
   int id PK
   string account
   string marketplace
   string operation_type
   string external_id
 }
 IMPORT_REVISION {
   int id PK
   int import_event_id FK
   string content_hash
   datetime occurred_at
   datetime imported_at
   string payload_reference
 }
 LISTING {
   int id PK
   int product_id FK
   string account
   string marketplace
   string external_sku
 }
 LOT {
   int id PK
   int product_id FK
   datetime received_at
   int qty
   bigint unit_cost
 }
 SALE {
   int id PK
   int listing_id FK
   datetime sold_at
   int qty
   bigint unit_price
 }
 ALLOCATION {
   int sale_id FK
   int lot_id FK
   int qty
 }
 CHARGE {
   int id PK
   int sale_id FK
   string kind
   bigint amount
 }
 REFUND {
   int id PK
   int sale_id FK
   int qty
   datetime returned_at
   bigint amount
 }
```

Суммы хранятся в копейках. Уникальность карточки задают `(marketplace, account, external_sku)`. Импортируемая операция определяется парой `(marketplace, account, operation_type, external_id)` — повтор с тем же хешем пропускается, изменение создаёт новую запись `IMPORT_REVISION`. В текущем прототипе таблица импорта и ревизий описана как целевая модель.

---

## Задание №3 · Развитие и эксплуатация

### 1. Интеграции с Ozon и Wildberries
- По расписанию забирать страницы операций каждого кабинета с повторным чтением скользящего окна последних периодов.
- Сохранять исходный payload, время события и время загрузки.
- **Идемпотентность:** уникальный ключ `(account, marketplace, operation_type, external_id)`. Одинаковый хеш пропускать, изменившийся — сохранять новой ревизией.
- **Изменения задним числом:** при изменении даты пересчитывать FIFO по товару с минимальной из старой и новой дат.
- **Контроль полноты:** продвигать курсор только после фиксации страницы, соблюдать rate-limit с exponential backoff, сверять количество строк и денежные итоги с отчётом площадки, показывать пропуски и время последней успешной синхронизации.

### 2. Производительность (если отчёт начал строиться 40 секунд)
- Разделить замеры: SQL, FIFO, сериализация/сеть, отрисовка.
- Проверить `EXPLAIN ANALYZE`, блокировки и лишние повторные запросы.
- Перейти от перебора партий в памяти к очереди партий по SKU, индексу `(product_id, occurred_at)`, снимкам открытых партий и дневным агрегатам по товару/площадке.
- Пересобирать только затронутые дни и атомарно переключать версию витрины. Цель: `p95 < 2 с` с автоматической сверкой сумм против полного пересчёта.

### 3. Стабильность, CI/CD и откаты
- В CI ([ci.yml](.github/workflows/ci.yml)) запускаются: проверка имён файлов, ссылок и синтаксиса, автотесты (FIFO, дефицит, персистентность, фильтры, изоляция сессий, протокольные тесты MCP), проверка типов `tsc --noEmit`, сборка `vite build`, сборка Docker-образа, пуш в GHCR и **smoke-test** опубликованного `digest`.
- Выкладка ([deploy.yml](.github/workflows/deploy.yml)) идёт **по неизменяемому `digest`** в изолированный `/home/deploy/expim` (отдельная сеть `expim_net`, отдельный Nginx TLS на `:8443`, без влияния на другие сервисы на VPS).
- После успешного healthcheck сохраняется `.prev_digest` и точечно удаляются старые образы `ghcr.io/xomekl/expim` (остаются текущий и предыдущий для отката). При сбое healthcheck выполняется автоматический откат.

### 4. Работа с ИИ
- **Роль человека:** Александр формулировал цели, выбирал дизайн (C+), проводил ревью кода/UI (нашёл путаницу цветов `Ozon` / `Приход`, отсутствие брендовых цветов, неясность кнопки «Настроить», несоответствие дат в туре, отсутствие точки входа к MCP в UI) и принимал решения по публикации.
- **Роль ИИ-агентов:** Codex и Antigravity помогали исследовать требования, предлагать варианты, реализовывать код, тесты, CI/CD и документацию.
- **Контроль качества:** все денежные расчёты выполняет детерминированный код (модель в вычислениях не участвует). Ключевые инварианты, откат при дефиците, изоляция сессий и протокол MCP закреплены автотестами.
- **Найденные ошибки ИИ:** ранний план ошибочно называл задачу полным CRUD (оставлены просмотр, добавление и сброс демо); при ревью найдены и исправлены даты в шапке/складе во время тура, пустое сообщение при неизменной себестоимости, пропуск `api.mjs`/`ledger.mjs` в build-стадии `Dockerfile`.

### 5. Что улучшить дальше (≥3 неучтённых требования и риска)
1. **Возвраты и брак:** отделить денежный возврат покупателю от физического возврата на склад, чтобы повреждённый товар не попадал в доступный остаток.
2. **Закрытие месяца и ревизии:** запретить тихое переписывание утверждённого отчёта — журнал корректировок, права доступа и причина расхождений.
3. **Нераспределённые расходы:** общая реклама, хранение и штрафы без привязки к продаже должны отображаться отдельной строкой, чтобы не завышать доходность SKU.
4. **Прогноз исчерпания запасов:** после сверки данных добавить расчёт точки дозаказа с учётом срока поставки, чтобы не замораживать оборотный капитал.

---

## Документация проекта

- **Процесс и хронология:** [AGENTS.md](AGENTS.md) · [docs/history.md](docs/history.md) · [docs/results.md](docs/results.md) · [docs/ai-workflow.md](docs/ai-workflow.md)
- **Спецификации:** [001-ledger](docs/specs/001-ledger.md) · [002-tour](docs/specs/002-tour.md) · [003-mcp](docs/specs/003-mcp.md) · [004-overview](docs/specs/004-overview.md) · [010-ux-review](docs/specs/010-ux-review.md) · [013-mcp-local](docs/specs/013-mcp-local.md) · [014-isolation-docker](docs/specs/014-isolation-docker.md)
- **Архитектурные решения (ADR):** [0001-local-storage](docs/adr/0001-local-storage.md) · [0002-fifo](docs/adr/0002-fifo.md) · [0004-stack](docs/adr/0004-stack.md) · [0005-vps](docs/adr/0005-vps.md) · [0006-mcp](docs/adr/0006-mcp.md) · [0009-react-ui](docs/adr/0009-react-ui.md) · [0010-finance](docs/adr/0010-finance.md) · [0013-mcp-local](docs/adr/0013-mcp-local.md)
- **Product Discovery и UX:** [docs/product/discovery.md](docs/product/discovery.md) · [docs/product/demo.md](docs/product/demo.md) · [docs/ux/research.md](docs/ux/research.md) · [docs/ux/design-system.md](docs/ux/design-system.md)

## Термины

- **FIFO** (*First In, First Out*) — списание товара сначала из самой ранней доступной закупочной партии. Для 2 шт. товара А от 5 декабря: `800 + 1 000 = 1 800 ₽`.
- **Маржинальность** — доля прибыли в выручке (`1 610 / 6 900 ≈ 23,33%` в исходном отчёте).
- **MCP** (*Model Context Protocol*) — открытый протокол подключения ИИ-клиентов к инструментам данных.
