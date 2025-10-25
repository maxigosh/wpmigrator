const fs = require('fs');
const path = require('path');
const database = require('./database');
const files = require('./files');
const config = require('./config');

/**
 * Экспортирует WordPress сайт
 * @param {Object} options - Параметры экспорта
 * @param {string} options.configPath - Путь к файлу конфигурации
 * @param {string} options.outputPath - Путь для сохранения резервной копии
 * @param {Function} options.onProgress - Callback для отслеживания прогресса
 * @returns {Promise<Object>} Результат экспорта
 */
async function exportSite(options) {
  const { configPath, outputPath, onProgress } = options;

  // Загружаем конфигурацию
  if (onProgress) onProgress('Loading configuration...');
  const cfg = config.loadConfig(configPath);

  // Проверяем подключение к БД
  if (onProgress) onProgress('Testing database connection...');
  const dbConnected = await database.testConnection(cfg.database);
  if (!dbConnected) {
    throw new Error('Failed to connect to database');
  }

  // Создаем временную директорию
  const tempDir = path.join(process.cwd(), '.wpmigrator_temp');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }

  try {
    // Экспортируем базу данных
    if (onProgress) onProgress('Exporting database...');
    const sqlPath = path.join(tempDir, 'database.sql');
    await database.exportDatabase(cfg.database, sqlPath);

    // Создаем полную резервную копию
    if (onProgress) onProgress('Creating backup archive...');
    const manifest = {
      wordpress_version: cfg.wordpress.version || 'unknown',
      site_url: cfg.wordpress.url,
      database_name: cfg.database.database
    };

    await files.createFullBackup(
      cfg.wordpress.path,
      sqlPath,
      outputPath,
      manifest
    );

    // Очищаем временные файлы
    fs.unlinkSync(sqlPath);

    const stats = fs.statSync(outputPath);

    return {
      success: true,
      outputPath,
      size: files.formatFileSize(stats.size),
      sizeBytes: stats.size
    };
  } finally {
    // Удаляем временную директорию
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  }
}

/**
 * Импортирует WordPress сайт
 * @param {Object} options - Параметры импорта
 * @param {string} options.backupPath - Путь к резервной копии
 * @param {string} options.configPath - Путь к файлу конфигурации
 * @param {Function} options.onProgress - Callback для отслеживания прогресса
 * @returns {Promise<Object>} Результат импорта
 */
async function importSite(options) {
  const { backupPath, configPath, onProgress } = options;

  if (!fs.existsSync(backupPath)) {
    throw new Error(`Backup file not found: ${backupPath}`);
  }

  // Загружаем конфигурацию
  if (onProgress) onProgress('Loading configuration...');
  const cfg = config.loadConfig(configPath);

  // Создаем временную директорию
  const tempDir = path.join(process.cwd(), '.wpmigrator_temp');
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
  }

  try {
    // Извлекаем архив
    if (onProgress) onProgress('Extracting backup archive...');
    await files.restoreFiles(backupPath, tempDir);

    // Импортируем базу данных
    const sqlPath = path.join(tempDir, 'database.sql');
    if (fs.existsSync(sqlPath)) {
      if (onProgress) onProgress('Importing database...');
      await database.importDatabase(cfg.database, sqlPath);
    }

    // Восстанавливаем файлы
    if (onProgress) onProgress('Restoring files...');
    const filesToRestore = [
      'wp-content',
      'wp-config.php',
      '.htaccess'
    ];

    for (const file of filesToRestore) {
      const sourcePath = path.join(tempDir, file);
      const destPath = path.join(cfg.wordpress.path, file);

      if (fs.existsSync(sourcePath)) {
        // Создаем резервную копию существующего файла
        if (fs.existsSync(destPath)) {
          const backupPath = `${destPath}.backup.${Date.now()}`;
          fs.renameSync(destPath, backupPath);
        }

        // Копируем новый файл
        if (fs.statSync(sourcePath).isDirectory()) {
          fs.cpSync(sourcePath, destPath, { recursive: true });
        } else {
          fs.copyFileSync(sourcePath, destPath);
        }
      }
    }

    return {
      success: true,
      message: 'Import completed successfully'
    };
  } finally {
    // Удаляем временную директорию
    if (fs.existsSync(tempDir)) {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  }
}

/**
 * Заменяет URL в базе данных WordPress
 * @param {Object} options - Параметры замены
 * @param {string} options.configPath - Путь к файлу конфигурации
 * @param {string} options.oldUrl - Старый URL
 * @param {string} options.newUrl - Новый URL
 * @param {Function} options.onProgress - Callback для отслеживания прогресса
 * @returns {Promise<Object>} Результат замены
 */
async function replaceUrl(options) {
  const { configPath, oldUrl, newUrl, onProgress } = options;

  // Загружаем конфигурацию
  if (onProgress) onProgress('Loading configuration...');
  const cfg = config.loadConfig(configPath);

  // Выполняем замену URL
  if (onProgress) onProgress(`Replacing ${oldUrl} with ${newUrl}...`);
  const replacements = await database.replaceUrl(cfg.database, oldUrl, newUrl);

  return {
    success: true,
    replacements,
    message: `Successfully replaced ${replacements} occurrences`
  };
}

/**
 * Получает информацию о WordPress сайте
 * @param {string} configPath - Путь к файлу конфигурации
 * @returns {Promise<Object>} Информация о сайте
 */
async function getSiteInfo(configPath) {
  const cfg = config.loadConfig(configPath);

  const info = {
    wordpress_path: cfg.wordpress.path,
    site_url: cfg.wordpress.url,
    database: {
      host: cfg.database.host,
      name: cfg.database.database,
      connected: await database.testConnection(cfg.database)
    }
  };

  // Получаем размер wp-content
  const wpContentPath = path.join(cfg.wordpress.path, 'wp-content');
  if (fs.existsSync(wpContentPath)) {
    const size = files.getDirectorySize(wpContentPath);
    info.wp_content_size = files.formatFileSize(size);
    info.wp_content_size_bytes = size;
  }

  return info;
}

module.exports = {
  exportSite,
  importSite,
  replaceUrl,
  getSiteInfo
};
