#!/usr/bin/env node

const { Command } = require('commander');
const ora = require('ora');
const chalk = require('chalk');
const path = require('path');
const fs = require('fs');
const wpmigrator = require('./index');
const config = require('./config');

const program = new Command();

program
  .name('wpmigrator')
  .description('WordPress migration tool for exporting and importing WordPress sites')
  .version('1.0.0');

// Команда export
program
  .command('export')
  .description('Export WordPress site to a backup file')
  .option('-c, --config <path>', 'Path to configuration file', 'config.json')
  .option('-o, --output <path>', 'Output path for backup file', 'backup.zip')
  .action(async (options) => {
    const spinner = ora('Starting export...').start();

    try {
      const result = await wpmigrator.exportSite({
        configPath: options.config,
        outputPath: options.output,
        onProgress: (message) => {
          spinner.text = message;
        }
      });

      spinner.succeed(chalk.green(`Export completed successfully!`));
      console.log(chalk.blue(`Output: ${result.outputPath}`));
      console.log(chalk.blue(`Size: ${result.size}`));
    } catch (error) {
      spinner.fail(chalk.red(`Export failed: ${error.message}`));
      process.exit(1);
    }
  });

// Команда import
program
  .command('import')
  .description('Import WordPress site from a backup file')
  .option('-f, --file <path>', 'Path to backup file', 'backup.zip')
  .option('-c, --config <path>', 'Path to configuration file', 'config.json')
  .action(async (options) => {
    const spinner = ora('Starting import...').start();

    try {
      const result = await wpmigrator.importSite({
        backupPath: options.file,
        configPath: options.config,
        onProgress: (message) => {
          spinner.text = message;
        }
      });

      spinner.succeed(chalk.green(result.message));
    } catch (error) {
      spinner.fail(chalk.red(`Import failed: ${error.message}`));
      process.exit(1);
    }
  });

// Команда replace-url
program
  .command('replace-url')
  .description('Replace old URL with new URL in WordPress database')
  .option('-c, --config <path>', 'Path to configuration file', 'config.json')
  .option('--old-url <url>', 'Old URL to replace')
  .option('--new-url <url>', 'New URL')
  .action(async (options) => {
    if (!options.oldUrl || !options.newUrl) {
      console.error(chalk.red('Error: Both --old-url and --new-url are required'));
      process.exit(1);
    }

    const spinner = ora('Replacing URLs...').start();

    try {
      const result = await wpmigrator.replaceUrl({
        configPath: options.config,
        oldUrl: options.oldUrl,
        newUrl: options.newUrl,
        onProgress: (message) => {
          spinner.text = message;
        }
      });

      spinner.succeed(chalk.green(result.message));
      console.log(chalk.blue(`Replacements made: ${result.replacements}`));
    } catch (error) {
      spinner.fail(chalk.red(`URL replacement failed: ${error.message}`));
      process.exit(1);
    }
  });

// Команда info
program
  .command('info')
  .description('Display information about WordPress site')
  .option('-c, --config <path>', 'Path to configuration file', 'config.json')
  .action(async (options) => {
    const spinner = ora('Loading site information...').start();

    try {
      const info = await wpmigrator.getSiteInfo(options.config);

      spinner.succeed(chalk.green('Site information loaded'));
      console.log('\n' + chalk.bold('WordPress Site Information:'));
      console.log(chalk.blue('WordPress Path:'), info.wordpress_path);
      console.log(chalk.blue('Site URL:'), info.site_url);
      console.log(chalk.blue('Database Host:'), info.database.host);
      console.log(chalk.blue('Database Name:'), info.database.name);
      console.log(
        chalk.blue('Database Connection:'),
        info.database.connected ? chalk.green('OK') : chalk.red('Failed')
      );

      if (info.wp_content_size) {
        console.log(chalk.blue('wp-content Size:'), info.wp_content_size);
      }
    } catch (error) {
      spinner.fail(chalk.red(`Failed to load site info: ${error.message}`));
      process.exit(1);
    }
  });

// Команда init
program
  .command('init')
  .description('Create a default configuration file')
  .option('-o, --output <path>', 'Output path for config file', 'config.json')
  .action((options) => {
    if (fs.existsSync(options.output)) {
      console.log(chalk.yellow(`Warning: ${options.output} already exists`));
      process.exit(1);
    }

    const defaultConfig = config.createDefaultConfig();
    config.saveConfig(options.output, defaultConfig);

    console.log(chalk.green(`Configuration file created: ${options.output}`));
    console.log(chalk.blue('Please edit the file with your WordPress details'));
  });

// Обработка ошибок
program.exitOverride();

try {
  program.parse(process.argv);
} catch (err) {
  if (err.code !== 'commander.help' && err.code !== 'commander.version') {
    console.error(chalk.red(err.message));
    process.exit(1);
  }
}

// Показываем help если команда не указана
if (!process.argv.slice(2).length) {
  program.outputHelp();
}
