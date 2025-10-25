const fs = require('fs');
const path = require('path');
const archiver = require('archiver');
const extract = require('extract-zip');

/**
 * Создает резервную копию файлов WordPress
 * @param {string} wpPath - Путь к WordPress
 * @param {string} outputPath - Путь для сохранения архива
 * @returns {Promise<string>} Путь к созданному архиву
 */
async function backupFiles(wpPath, outputPath) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(wpPath)) {
      reject(new Error(`WordPress path not found: ${wpPath}`));
      return;
    }

    const output = fs.createWriteStream(outputPath);
    const archive = archiver('zip', {
      zlib: { level: 9 } // Максимальное сжатие
    });

    output.on('close', () => {
      resolve(outputPath);
    });

    archive.on('error', (err) => {
      reject(err);
    });

    archive.pipe(output);

    // Пути для резервного копирования
    const pathsToBackup = [
      'wp-content/themes',
      'wp-content/plugins',
      'wp-content/uploads',
      'wp-config.php',
      '.htaccess'
    ];

    for (const relativePath of pathsToBackup) {
      const fullPath = path.join(wpPath, relativePath);

      if (!fs.existsSync(fullPath)) {
        continue;
      }

      const stats = fs.statSync(fullPath);

      if (stats.isDirectory()) {
        archive.directory(fullPath, relativePath);
      } else if (stats.isFile()) {
        archive.file(fullPath, { name: relativePath });
      }
    }

    archive.finalize();
  });
}

/**
 * Извлекает файлы из архива
 * @param {string} archivePath - Путь к архиву
 * @param {string} destinationPath - Путь для извлечения
 * @returns {Promise<void>}
 */
async function restoreFiles(archivePath, destinationPath) {
  if (!fs.existsSync(archivePath)) {
    throw new Error(`Archive not found: ${archivePath}`);
  }

  if (!fs.existsSync(destinationPath)) {
    fs.mkdirSync(destinationPath, { recursive: true });
  }

  try {
    await extract(archivePath, { dir: path.resolve(destinationPath) });
  } catch (error) {
    throw new Error(`Failed to extract archive: ${error.message}`);
  }
}

/**
 * Создает полную резервную копию (файлы + база данных)
 * @param {string} wpPath - Путь к WordPress
 * @param {string} sqlFilePath - Путь к SQL дампу
 * @param {string} outputPath - Путь для сохранения архива
 * @param {Object} manifest - Метаданные миграции
 * @returns {Promise<string>} Путь к созданному архиву
 */
async function createFullBackup(wpPath, sqlFilePath, outputPath, manifest = {}) {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(outputPath);
    const archive = archiver('zip', {
      zlib: { level: 9 }
    });

    output.on('close', () => {
      resolve(outputPath);
    });

    archive.on('error', (err) => {
      reject(err);
    });

    archive.pipe(output);

    // Добавляем SQL дамп
    if (fs.existsSync(sqlFilePath)) {
      archive.file(sqlFilePath, { name: 'database.sql' });
    }

    // Добавляем файлы WordPress
    const pathsToBackup = [
      'wp-content/themes',
      'wp-content/plugins',
      'wp-content/uploads',
      'wp-config.php',
      '.htaccess'
    ];

    for (const relativePath of pathsToBackup) {
      const fullPath = path.join(wpPath, relativePath);

      if (!fs.existsSync(fullPath)) {
        continue;
      }

      const stats = fs.statSync(fullPath);

      if (stats.isDirectory()) {
        archive.directory(fullPath, relativePath);
      } else if (stats.isFile()) {
        archive.file(fullPath, { name: relativePath });
      }
    }

    // Добавляем манифест
    const manifestData = {
      version: '1.0.0',
      created: new Date().toISOString(),
      ...manifest
    };

    archive.append(JSON.stringify(manifestData, null, 2), { name: 'manifest.json' });

    archive.finalize();
  });
}

/**
 * Получает размер директории
 * @param {string} dirPath - Путь к директории
 * @returns {number} Размер в байтах
 */
function getDirectorySize(dirPath) {
  let size = 0;

  if (!fs.existsSync(dirPath)) {
    return 0;
  }

  const files = fs.readdirSync(dirPath);

  for (const file of files) {
    const filePath = path.join(dirPath, file);
    const stats = fs.statSync(filePath);

    if (stats.isDirectory()) {
      size += getDirectorySize(filePath);
    } else {
      size += stats.size;
    }
  }

  return size;
}

/**
 * Форматирует размер файла для отображения
 * @param {number} bytes - Размер в байтах
 * @returns {string} Отформатированная строка
 */
function formatFileSize(bytes) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(2)} ${units[unitIndex]}`;
}

module.exports = {
  backupFiles,
  restoreFiles,
  createFullBackup,
  getDirectorySize,
  formatFileSize
};
