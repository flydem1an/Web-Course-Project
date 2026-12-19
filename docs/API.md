# HTTP API

Префікс `/api/v1`. Тіла запитів і відповідей — JSON. Захищені маршрути приймають `Authorization: Bearer <token>`. Списки з пагінацією використовують `page` (типово 1), `page_size` (типово 20, максимум 100) і повертають `items`, `total`, `page`, `page_size`. Дати — `YYYY-MM-DD` у `Europe/Kyiv`. Дата й час передаються в ISO 8601 з `Z` або явним зміщенням, відповіді містять UTC. Поля `*_minor` — ціла кількість копійок.

## Каталог і доступність

| Метод і шлях | Доступ | Контракт |
| --- | --- | --- |
| `GET /services` | Усі | Активні послуги. Поля `id`, `name`, `description`, `duration_minutes`, `price_minor` |
| `GET /barbers` | Усі | Активні майстри. Необов’язковий `service_id` фільтрує майстрів за доступною послугою. Поля `id`, `full_name`, `bio`, `photo_path` |
| `GET /availability` | Усі | Обов’язкові `barber_id`, `service_id`, `date`. Відповідь `date`, `timezone`, `duration_minutes`, `price_minor`, `slots` з `starts_at`, `ends_at`. За відсутності часу повертає порожній `slots` |
| `GET /reviews` | Усі | Опубліковані відгуки зі скороченим іменем автора, оцінкою, коментарем та датою. Фільтр `barber_id`, пагінація |

Для перенесення клієнт або адміністратор додає `appointment_id` до `/availability`. Сервер перевіряє право редагування, збіг `barber_id` і `service_id`, бере клієнта та тривалість і ціну зі збереженого запису й виключає його з розрахунку перетину. Для нового запису авторизований клієнт бачить слоти з урахуванням власних записів. Адміністратор може передати `client_id` з наявним активним клієнтом для такої самої фільтрації. Гість отримує слоти з урахуванням календаря майстра. Галерея відображається frontend зі статичних ресурсів.

## Автентифікація і профіль

Реєстрація приймає пароль від 12 до 128 символів. Запити реєстрації, входу та редагування профілю відхиляють невідомі поля. Для перевірки доступного API першого етапу відкрий [локальну документацію OpenAPI](http://127.0.0.1:8000/api/docs). Контракти каталогу, бронювання та робочих кабінетів описують заплановані етапи.

| Метод і шлях | Доступ | Контракт |
| --- | --- | --- |
| `POST /auth/register` | Гість | `email`, `password`, `full_name`, необов’язковий `phone`. Створює `client`, повертає профіль (`201`) |
| `POST /auth/login` | Усі | `email`, `password`. Повертає `access_token`, `token_type`, `expires_in` (`200`) |
| `GET /me` | Усі ролі | Повертає власні `id`, `email`, `role`, `full_name`, `phone` |
| `PATCH /me` | Клієнт | Змінює `full_name` та `phone`, повертає профіль |

## Записи, календар і відгуки

| Метод і шлях | Доступ | Контракт |
| --- | --- | --- |
| `POST /appointments` | Клієнт | `service_id`, `barber_id`, `starts_at`, `expected_price_minor`, `expected_duration_minutes`. Власник визначається з JWT. Повертає створений запис (`201`) |
| `GET /appointments` | Клієнт | Власні записи. `view=upcoming\|history`, пагінація. Майбутні впорядковано за зростанням часу, історію — за спаданням |
| `GET /appointments/{id}` | Клієнт, барбер, адміністратор | Один запис у межах прав. Клієнту доступний власний відгук або ознака можливості його додати |
| `POST /appointments/{id}/cancel` | Власник, адміністратор | Без тіла. Повертає запис зі статусом `cancelled` |
| `POST /appointments/{id}/reschedule` | Власник, адміністратор | `starts_at`. Повертає запис із новим часом і збереженими умовами |
| `POST /appointments/{id}/complete` | Призначений барбер, адміністратор | Без тіла. Повертає запис зі статусом `completed` |
| `POST /appointments/{id}/no-show` | Адміністратор | Без тіла. Повертає запис зі статусом `no_show` |
| `POST /appointments/{id}/review` | Власник | `rating`, необов’язковий `comment`. Повертає відгук `pending` (`201`) |
| `GET /barber/appointments` | Барбер | Власний календар записів. `date_from`, `date_to`, необов’язковий `status`, пагінація |
| `GET /barber/schedule` | Барбер | Власні інтервали графіка з `work_date`, `starts_at`, `ends_at` за `date_from`, `date_to` |
| `GET /barber/reviews` | Барбер | Опубліковані відгуки за власними записами, пагінація |

Запис у відповіді містить `id`, `service_id`, `service_name`, `barber_id`, `barber_name`, `starts_at`, `ends_at`, `status`, `duration_minutes`, `price_minor`. Барбер і адміністратор бачать ім’я клієнта в доступних їм записах. Адміністратор також бачить `client_id`. Для списків з однаковим часом `id` є другим ключем сортування. Дії над записом застосовують переходи й часові умови з [REQUIREMENTS.md](REQUIREMENTS.md#стани-й-операції-із-записом).

## Адміністрування

Усі маршрути цього розділу доступні лише адміністратору.

| Метод і шлях | Контракт |
| --- | --- |
| `GET /admin/services` | Список послуг з активністю, включно з деактивованими, пагінація |
| `POST /admin/services`, `PATCH /admin/services/{id}` | Створення (`201`) і зміна `name`, `description`, `price_minor`, `duration_minutes`, `is_active` |
| `GET /admin/barbers` | Список майстрів з активністю та `service_ids`, пагінація |
| `POST /admin/barbers`, `PATCH /admin/barbers/{id}` | Створення (`201`) приймає `email`, `password`, `full_name`, `bio`, необов’язковий `photo_path`. Зміна приймає `full_name`, `bio`, `photo_path`, `is_active` |
| `PUT /admin/barbers/{id}/services` | Замінити перелік прив’язок через `service_ids`. Повертає збережений список |
| `GET /admin/barbers/{id}/schedule` | Інтервали майстра за `date_from`, `date_to` |
| `PUT /admin/barbers/{id}/schedule/{date}` | Заміна інтервалів дня через `intervals` з `starts_at`, `ends_at`. Порожній список задає вихідний. Повертає результат |
| `GET /admin/clients` | Пошук за ім’ям або email (`search`), фільтр `is_active`, пагінація |
| `PATCH /admin/clients/{id}` | Зміна `full_name`, `phone`, `is_active`. Повертає профіль клієнта |
| `GET /admin/appointments` | `date_from`, `date_to`, фільтри `barber_id`, `client_id`, `status`, пагінація |
| `POST /admin/appointments` | Тіло як у `POST /appointments` плюс `client_id`. Повертає запис (`201`). Подальші дії — через маршрути записів |
| `GET /admin/reviews` | Список з фільтром `status`, пагінація |
| `PATCH /admin/reviews/{id}` | `status=published` або `status=hidden`. Повертає відгук |
| `GET /admin/dashboard` | Агреговані показники зі звіту для dashboard |
| `GET /admin/reports/appointments` | Повний звіт за `date_from`, `date_to`, включно з датами періоду та часом формування |

Для обох маршрутів звітності `date_from` і `date_to` обов’язкові та включні, максимальний період становить 366 календарних днів. Обидві відповіді містять `generated_at`, `date_from`, `date_to`, `appointments_total`, `counts_by_status`, `revenue_minor`, `services` і `barbers`. Елемент `services` містить `service_id`, `name`, `completed_count`. Елемент `barbers` містить `barber_id`, `full_name`, `working_minutes`, `completed_minutes`, `utilization_percent` (два десяткові знаки або `null`). Звіт додатково містить `daily`, де кожен елемент має місцеву `date`, `counts_by_status` і `revenue_minor`. Сторінка frontend використовує відповідь звіту для друку. Формули наведено у [REQUIREMENTS.md](REQUIREMENTS.md#статистика-і-звіт).

## Помилки

Форма помилки — `error.code`, `error.message`, необов’язкове `error.fields` для проблемних полів. Інтерфейс локалізує повідомлення за стабільними кодами.

| HTTP | Коли повертається |
| --- | --- |
| `401` | Відсутній, недійсний або прострочений JWT. Вхід з неправильними даними або деактивованим акаунтом |
| `403` | Роль не має доступу до операції або акаунт деактивовано для вже виданого JWT |
| `404` | Ресурс відсутній або лежить поза дозволеною областю користувача |
| `409` | `SLOT_UNAVAILABLE`, `SERVICE_CHANGED`, `BOOKING_LOCKED`, `INVALID_STATUS_TRANSITION`, `SCHEDULE_CONFLICT`, `FUTURE_APPOINTMENTS_EXIST`, `EMAIL_IN_USE` або `REVIEW_ALREADY_EXISTS` |
| `422` | Некоректні поля, діапазон дат, межі графіка, часовий пояс або значення статусу |
| `429` | Перевищено обмеження частоти спроб входу |

`BOOKING_LOCKED` означає, що сплив термін скасування чи перенесення. `SERVICE_CHANGED` також застосовується, якщо обрана послуга чи прив’язка стала недоступною на момент запису. `SCHEDULE_CONFLICT` застосовується до редагування графіка зі стартованим інтервалом, накладання інтервалів або невміщення наявного запису. `FUTURE_APPOINTMENTS_EXIST` повертається, якщо деактивація майстра або зміна його прив’язок зачепить незавершене бронювання. `INVALID_STATUS_TRANSITION` охоплює недопустиму зміну стану, зокрема спробу передчасного завершення.
