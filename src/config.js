const fs = require('fs');
const path = require('path');

/**
 * Загружает конфигурацию из файла
 * @param {string} configPath - Путь к файлу конфигурации
 * @returns {Object} Конфигурация
 */
function loadConfig(configPath) {
  if (!fs.existsSync(configPath)) {
    throw new Error(`Configuration file not found: ${configPath}`);
  }

  try {
    const configContent = fs.readFileSync(configPath, 'utf8');
    const config = JSON.parse(configContent);

    validateConfig(config);

    return config;
  } catch (error) {
    throw new Error(`Failed to load configuration: ${error.message}`);
  }
}

/**
 * Проверяет корректность конфигурации
 * @param {Object} config - Конфигурация для проверки
 */
function validateConfig(config) {
  if (!config.database) {
    throw new Error('Database configuration is missing');
  }

  const requiredDbFields = ['host', 'user', 'password', 'database'];
  for (const field of requiredDbFields) {
    if (!config.database[field]) {
      throw new Error(`Database configuration missing field: ${field}`);
    }
  }

  if (!config.wordpress) {
    throw new Error('WordPress configuration is missing');
  }

  if (!config.wordpress.path) {
    throw new Error('WordPress path is missing in configuration');
  }
}

/**
 * Создает конфигурацию по умолчанию
 * @returns {Object} Конфигурация по умолчанию
 */
function createDefaultConfig() {
  return {
    database: {
      host: 'localhost',
      user: 'wp_user',
      password: '',
      database: 'wordpress_db',
      port: 3306
    },
    wordpress: {
      path: '/var/www/html/wordpress',
      url: 'http://localhost'
    }
  };
}

/**
 * Сохраняет конфигурацию в файл
 * @param {string} configPath - Путь к файлу конфигурации
 * @param {Object} config - Конфигурация для сохранения
 */
function saveConfig(configPath, config) {
  try {
    const configContent = JSON.stringify(config, null, 2);
    fs.writeFileSync(configPath, configContent, 'utf8');
  } catch (error) {
    throw new Error(`Failed to save configuration: ${error.message}`);
  }
}

module.exports = {
  loadConfig,
  validateConfig,
  createDefaultConfig,
  saveConfig
};
