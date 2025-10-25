const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');

/**
 * Создает подключение к базе данных
 * @param {Object} dbConfig - Конфигурация базы данных
 * @returns {Promise<Connection>} MySQL подключение
 */
async function createConnection(dbConfig) {
  try {
    const connection = await mysql.createConnection({
      host: dbConfig.host,
      user: dbConfig.user,
      password: dbConfig.password,
      database: dbConfig.database,
      port: dbConfig.port || 3306
    });
    return connection;
  } catch (error) {
    throw new Error(`Failed to connect to database: ${error.message}`);
  }
}

/**
 * Экспортирует базу данных в SQL файл
 * @param {Object} dbConfig - Конфигурация базы данных
 * @param {string} outputPath - Путь для сохранения дампа
 * @returns {Promise<string>} Путь к созданному файлу
 */
async function exportDatabase(dbConfig, outputPath) {
  const connection = await createConnection(dbConfig);

  try {
    // Получаем список всех таблиц
    const [tables] = await connection.query('SHOW TABLES');
    const tableNames = tables.map(row => Object.values(row)[0]);

    let sqlDump = `-- WordPress Database Export\n`;
    sqlDump += `-- Database: ${dbConfig.database}\n`;
    sqlDump += `-- Date: ${new Date().toISOString()}\n\n`;
    sqlDump += `SET FOREIGN_KEY_CHECKS=0;\n\n`;

    // Экспортируем каждую таблицу
    for (const tableName of tableNames) {
      sqlDump += `-- Table: ${tableName}\n`;

      // Получаем структуру таблицы
      const [createTable] = await connection.query(`SHOW CREATE TABLE \`${tableName}\``);
      sqlDump += `DROP TABLE IF EXISTS \`${tableName}\`;\n`;
      sqlDump += `${createTable[0]['Create Table']};\n\n`;

      // Получаем данные таблицы
      const [rows] = await connection.query(`SELECT * FROM \`${tableName}\``);

      if (rows.length > 0) {
        sqlDump += `-- Data for table: ${tableName}\n`;

        for (const row of rows) {
          const columns = Object.keys(row);
          const values = columns.map(col => {
            const value = row[col];
            if (value === null) return 'NULL';
            if (typeof value === 'number') return value;
            return `'${mysql.escape(value.toString()).slice(1, -1)}'`;
          });

          sqlDump += `INSERT INTO \`${tableName}\` (\`${columns.join('`, `')}\`) VALUES (${values.join(', ')});\n`;
        }
        sqlDump += '\n';
      }
    }

    sqlDump += `SET FOREIGN_KEY_CHECKS=1;\n`;

    // Сохраняем в файл
    fs.writeFileSync(outputPath, sqlDump, 'utf8');

    return outputPath;
  } finally {
    await connection.end();
  }
}

/**
 * Импортирует базу данных из SQL файла
 * @param {Object} dbConfig - Конфигурация базы данных
 * @param {string} sqlFilePath - Путь к SQL файлу
 * @returns {Promise<void>}
 */
async function importDatabase(dbConfig, sqlFilePath) {
  if (!fs.existsSync(sqlFilePath)) {
    throw new Error(`SQL file not found: ${sqlFilePath}`);
  }

  const connection = await createConnection(dbConfig);

  try {
    const sqlContent = fs.readFileSync(sqlFilePath, 'utf8');

    // Разбиваем на отдельные SQL команды
    const statements = sqlContent
      .split(';\n')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));

    // Выполняем каждую команду
    for (const statement of statements) {
      if (statement) {
        await connection.query(statement);
      }
    }
  } finally {
    await connection.end();
  }
}

/**
 * Заменяет старый URL на новый в базе данных WordPress
 * @param {Object} dbConfig - Конфигурация базы данных
 * @param {string} oldUrl - Старый URL
 * @param {string} newUrl - Новый URL
 * @returns {Promise<number>} Количество замен
 */
async function replaceUrl(dbConfig, oldUrl, newUrl) {
  const connection = await createConnection(dbConfig);
  let totalReplacements = 0;

  try {
    // Получаем префикс таблиц WordPress
    const [tables] = await connection.query("SHOW TABLES LIKE '%_options'");
    const optionsTable = tables.length > 0 ? Object.values(tables[0])[0] : 'wp_options';
    const prefix = optionsTable.replace('options', '');

    // Таблицы для замены URL
    const replacements = [
      { table: `${prefix}options`, columns: ['option_value'] },
      { table: `${prefix}posts`, columns: ['post_content', 'guid'] },
      { table: `${prefix}postmeta`, columns: ['meta_value'] },
      { table: `${prefix}comments`, columns: ['comment_content'] },
      { table: `${prefix}usermeta`, columns: ['meta_value'] }
    ];

    for (const { table, columns } of replacements) {
      for (const column of columns) {
        const query = `
          UPDATE ${table}
          SET ${column} = REPLACE(${column}, ?, ?)
          WHERE ${column} LIKE ?
        `;

        const [result] = await connection.query(query, [
          oldUrl,
          newUrl,
          `%${oldUrl}%`
        ]);

        totalReplacements += result.affectedRows;
      }
    }

    return totalReplacements;
  } finally {
    await connection.end();
  }
}

/**
 * Проверяет подключение к базе данных
 * @param {Object} dbConfig - Конфигурация базы данных
 * @returns {Promise<boolean>} true если подключение успешно
 */
async function testConnection(dbConfig) {
  try {
    const connection = await createConnection(dbConfig);
    await connection.end();
    return true;
  } catch (error) {
    return false;
  }
}

module.exports = {
  createConnection,
  exportDatabase,
  importDatabase,
  replaceUrl,
  testConnection
};
