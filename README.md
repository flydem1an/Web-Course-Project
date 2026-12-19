# КОНТУР

Курсова робота «Веб-орієнтована система для надання послуг барбершопу» з дисципліни «Вебтехнології та розробка вебзастосувань».

Система для одного барбершопу охоплює каталог послуг і галерею, онлайн-запис, кабінети клієнта й барбера, керування роботою закладу та звітність. Інтерфейс українською й адаптується до різних розмірів екрана.

**Стан проєкту** — доступні публічний каталог, онлайн-бронювання, три рольові кабінети, керування клієнтами й записами та модерація відгуків. Дедлайн здачі — 22 грудня 2026 року включно.

Стек — React, TypeScript, Vite і Tailwind CSS для клієнта, Python і FastAPI для серверного модульного моноліту, PostgreSQL, SQLAlchemy й Alembic для даних, JWT для автентифікації. Контроль версій — Git і GitHub.

«КОНТУР» — тимчасова назва. Видиму назву й заголовки вкладок можна змінити через `displayName` у [frontend/src/config/brand.ts](frontend/src/config/brand.ts).

## Запуск у Windows PowerShell

Потрібні Python 3.12, Node.js 22.12+ і запущений Docker Desktop з Docker Compose або локальний PostgreSQL 18 з кодуванням UTF-8. Починай кожен блок команд у корені репозиторію.

### Перше налаштування

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
@'
from pathlib import Path
from secrets import token_hex

config = Path('.env.example').read_text(encoding='utf-8')
config = config.replace('POSTGRES_PASSWORD=', f'POSTGRES_PASSWORD={token_hex(24)}')
config = config.replace('JWT_SECRET=', f'JWT_SECRET={token_hex(32)}')
with Path('.env').open('x', encoding='utf-8') as env:
    env.write(config)
'@ | .\.venv\Scripts\python.exe -
docker compose up -d --wait db
.\.venv\Scripts\python.exe -m alembic -c backend/alembic.ini upgrade head
```

Команда генерації створює `.env` один раз. Для повторного запуску збережи наявний файл і пароль БД. PostgreSQL у Compose слухає `127.0.0.1:5432`. Для іншого локального порту зміни `POSTGRES_PORT` у `.env` перед `docker compose up`.

<details>
<summary>Запуск із локальним PostgreSQL без Docker</summary>

Якщо PostgreSQL уже запущено на комп’ютері, заміни команду `docker compose up` створенням ролі й бази. У консолі `psql` або SQL Shell під адміністратором PostgreSQL виконай такі команди.

```sql
CREATE ROLE kontur LOGIN;
\password kontur
CREATE DATABASE kontur OWNER kontur;
\q
```

Коли `\password` попросить пароль, введи значення `POSTGRES_PASSWORD` із `.env`. У `.env` мають збігатися реквізити локального сервера (`POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`). Після цього виконай команду `alembic upgrade head` з попереднього блоку.

</details>

Для локальної демонстрації створи акаунти трьох ролей, послуги та майстрів із графіками. Команда запитає один спільний демонстраційний пароль і підтвердження. Пароль має містити від 12 до 128 символів. Повторний запуск зберігає паролі наявних акаунтів. Додаткові майстри мають адреси `demo.barber.2@example.com` і `demo.barber.3@example.com`.

```powershell
Push-Location backend
..\.venv\Scripts\python.exe -m app.cli seed-demo
Pop-Location
```

Для створення окремого адміністратора виконай `..\.venv\Scripts\python.exe -m app.cli create-admin --email admin@example.com --name "Ім’я адміністратора"` з `backend` і введи окремий пароль. Демонстраційні акаунти призначені для локальної розробки.

### Запуск застосунку

Термінал 1, з кореня репозиторію.

```powershell
Set-Location backend
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000 --no-proxy-headers
```

Термінал 2, з кореня репозиторію.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Інтерфейс доступний на [127.0.0.1:5173](http://127.0.0.1:5173/), інтерактивна документація API — на [127.0.0.1:8000/api/docs](http://127.0.0.1:8000/api/docs). Для перевірки збірки виконай `npm.cmd run build` у `frontend`. Для зупинки процесів натисни `Ctrl+C` в обох терміналах. Якщо БД запущено через Compose, `docker compose stop db` у корені зупинить її зі збереженням даних.

### Як перевірити вхід

1. Відкрий [сторінку входу](http://127.0.0.1:5173/login). По черзі увійди під кожною адресою з таблиці, використовуючи введений у `seed-demo` пароль. Між спробами натискай «Вийти».

   | Демоадреса | Очікувана сторінка |
   | --- | --- |
   | `demo.client@example.com` | `/account` — особистий кабінет |
   | `demo.barber@example.com` | `/barber` — кабінет барбера |
   | `demo.admin@example.com` | `/admin` — кабінет адміністратора |

2. Увійди як клієнт, зміни ім’я або телефон і натисни «Зберегти профіль». Вийди та увійди знову. Перевір, що зміна збереглася і під іншою демоадресою видно дані її власника.
3. Спробуй відкрити `/admin`, увійшовши як клієнт. Застосунок поверне тебе до `/account`. Після виходу відкрий `/account` напряму. Застосунок переведе на `/login`.
4. Уведи неправильний пароль. Форма має показати повідомлення «Неправильна електронна пошта або пароль». Потім зареєструй нову адресу через [сторінку реєстрації](http://127.0.0.1:5173/register) та увійди. Новий обліковий запис відкриє `/account`.

JWT діє 60 хвилин і зберігається в пам’яті вкладки. Після повного оновлення сторінки потрібно увійти повторно.

Для перевірки запису відкрий [бронювання](http://127.0.0.1:5173/booking), обери послугу, майстра, день і вільний час, а потім підтвердь запис. Відкрий «Мої записи» в кабінеті клієнта для перенесення або скасування. Для цих дій обирай візит, до початку якого є щонайменше дві години.

У свіжій демобазі `seed-demo` додає минулий візит для `demo.client@example.com` і `demo.barber@example.com`. У кабінеті барбера відкрий «Записи» й познач його виконаним. Увійди як клієнт, відкрий «Історія» і залиш відгук. Увійди як адміністратор та опублікуй його в розділі «Відгуки». Опублікований відгук з’явиться на головній сторінці.

## Документація

| Файл | Зміст |
| --- | --- |
| [AGENTS.md](AGENTS.md) | Правила роботи з репозиторієм |
| [Вимоги](docs/REQUIREMENTS.md) | Ролі, правила бронювання, звітність і критерії приймання |
| [Архітектура](docs/ARCHITECTURE.md) | Модулі frontend і backend, дизайн та автентифікація |
| [База даних](docs/DATABASE.md) | Таблиці, зв’язки, обмеження та транзакції |
| [API](docs/API.md) | Маршрути, права доступу, запити й відповіді |
| [План](docs/TASKS.md) | Етапи реалізації та перевірки до дедлайну |

Макети головної сторінки та бронювання — [Barbershop у Figma](https://www.figma.com/design/ibNznuWLfKAf9se7wgcmQ0/Barbershop).
