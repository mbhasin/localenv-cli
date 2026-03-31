#!/usr/bin/env node

import { Command } from 'commander'
import chalk from 'chalk'
import { showBanner } from '../src/utils/ascii.js'
import { initCommand } from '../src/commands/init.js'
import { startCommand } from '../src/commands/start.js'
import { infoCommand } from '../src/commands/info.js'
import { helpCommand } from '../src/commands/help.js'
import { showInstallNudge, checkForUpdates, showUpdateNudge } from '../src/utils/update.js'
import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const pkg = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf-8'))

// Background version check — populates cache, never blocks
checkForUpdates(pkg.version)

// Show update nudge from cache — zero latency
await showUpdateNudge(pkg.version)

// Install nudge — only on npx runs
await showInstallNudge()

const program = new Command()

program
  .name('localenv')
  .description('Your environment follows you.')
  .version(pkg.version, '-v, --version')
  .addHelpCommand(false)
  .helpOption(false)

// Default
program
  .action(() => helpCommand())

// help
program
  .command('help [cmd]')
  .description('Show help for a command')
  .action((cmd) => {
    helpCommand(cmd)
  })

// init
program
  .command('init')
  .description('Initialize a project in the current directory')
  .action(initCommand)

// start
program
  .command('start [service]')
  .description('Start all services or a specific service')
  .action(startCommand)

// stop
program
  .command('stop')
  .description('Stop services')
  .action(() => {
    console.log(chalk.dim('\n  To stop a service: close its pane or press ctrl+c'))
    console.log(chalk.dim('  Full stop command coming in v0.2 with daemon support\n'))
  })

// info
program
  .command('info')
  .description('Show project and service configuration')
  .action(infoCommand)

// login (v0.2)
program
  .command('login')
  .description('Login to your localenv account — coming in v0.2')
  .action(() => {
    console.log(chalk.dim('\n  localenv login is coming in v0.2'))
    console.log(chalk.dim('  Follow the build at ') + chalk.white('localenv.com\n'))
  })

// sync (v0.2)
program
  .command('sync <direction>')
  .description('Push or pull your encrypted config — coming in v0.2')
  .action(() => {
    console.log(chalk.dim('\n  localenv sync is coming in v0.2'))
    console.log(chalk.dim('  Follow the build at ') + chalk.white('localenv.com\n'))
  })

// deploy (v0.2)
program
  .command('deploy')
  .description('Deploy to a target node — coming in v0.2')
  .option('--target <name>', 'deployment target')
  .action(() => {
    console.log(chalk.dim('\n  localenv deploy is coming in v0.2'))
    console.log(chalk.dim('  Follow the build at ') + chalk.white('localenv.com\n'))
  })

program.parse(process.argv)