# WPMigrator

Инструмент для миграции WordPress сайтов. Позволяет легко экспортировать и импортировать WordPress сайты, включая базу данных и файлы.

## Возможности

- Экспорт базы данных WordPress (MySQL/MariaDB)
- Резервное копирование файлов WordPress (themes, plugins, uploads)
- Импорт базы данных на новый сервер
- Автоматическая замена URL в базе данных
- Поддержка конфигурационных файлов
- CLI интерфейс для удобного использования

## Установка

```bash
npm install -g wpmigrator
```

## Использование

### Экспорт сайта

```bash
wpmigrator export --config config.json --output backup.zip
```

### Импорт сайта

```bash
wpmigrator import --file backup.zip --config config.json
```

### Замена URL

```bash
wpmigrator replace-url --old-url http://oldsite.com --new-url http://newsite.com --config config.json
```

## Конфигурация

Создайте файл `config.json`:

```json
{
  "database": {
    "host": "localhost",
    "user": "wp_user",
    "password": "password",
    "database": "wordpress_db",
    "port": 3306
  },
  "wordpress": {
    "path": "/var/www/html/wordpress",
    "url": "http://example.com"
  }
}
```

## Структура резервной копии

```
backup.zip
├── database.sql        # Дамп базы данных
├── wp-content/        # Содержимое wp-content
│   ├── themes/
│   ├── plugins/
│   └── uploads/
└── manifest.json      # Метаданные миграции
```

## Требования

- Node.js >= 14.0.0
- MySQL или MariaDB
- Доступ к файловой системе WordPress

## Лицензия

MIT
