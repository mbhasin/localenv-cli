import chalk from 'chalk'
import { showBanner } from '../utils/ascii.js'

const NOW = [
  { name: 'init',   usage: 'localenv init',            desc: 'Initialize a project in current directory' },
  { name: 'start',  usage: 'localenv start [service]', desc: 'Start all services or a specific service' },
  { name: 'stop',   usage: 'localenv stop',            desc: 'Stop services' },
  { name: 'info',   usage: 'localenv info',            desc: 'Show project and service configuration' },
]

const NEXT = [
  { name: 'login',  usage: 'localenv login',           desc: 'Login to your localenv account' },
  { name: 'sync',   usage: 'localenv sync <push|pull>',desc: 'Encrypted config sync across machines' },
  { name: 'deploy', usage: 'localenv deploy --target', desc: 'Deploy to a remote node' },
  { name: 'logs',   usage: 'localenv logs <service>',  desc: 'Stream live logs from a service' },
  { name: 'status', usage: 'localenv status',          desc: 'Live status of all running services' },
]

const DETAIL = {
  init: {
    details: [
      'Scans for Node.js, PHP/Laravel, Ruby, Python, Go, Rust',
      'Reads PORT= from .env files — localenv convention',
      'Generates .localenv.json — safe to commit, no secrets',
      'Asks if you want split view on start',
      'Supports monorepos — detects multiple services',
    ],
    example: [
      '$ cd ~/src/my-app',
      '$ localenv init',
      '  Detected: PHP / Laravel · port 8000 from .env',
      '  ✓ Created .localenv.json',
      '  Next: localenv start',
    ],
  },
  start: {
    details: [
      'Reads .localenv.json from current directory',
      'Frees conflicting ports automatically',
      'Substitutes $PORT in start commands',
      'Opens iTerm2 split view if configured',
      'Each pane owns its own service process',
    ],
    example: [
      '$ localenv start',
      '  ✓ 3 panes opened — close a pane to stop',
      '',
      '$ localenv start server',
      '  [server] starting on port 8000',
    ],
  },
  stop: {
    details: [
      'Close the service pane or press ctrl+c to stop a service',
      'Full daemon-based stop coming in v0.2',
    ],
    example: [
      '$ localenv stop',
    ],
  },
  info: {
    details: [
      'Reads .localenv.json and renders as an ascii tree',
      'Run from project root — shows all services',
      'Run from service directory — shows that service only',
      'Shows type, port, start command, working directory',
    ],
    example: [
      '$ localenv info',
      '  my-app · 2 services · split view',
      '',
      '  ├── server',
      '  │   ├── type:  php',
      '  │   ├── port:  8000',
      '  │   └── cmd:   php artisan serve --port $PORT',
      '  │',
      '  └── client',
      '      ├── type:  node',
      '      ├── port:  3000',
      '      └── cmd:   npm run dev -- --port $PORT',
    ],
  },
}

export function helpCommand(commandName) {
  if (commandName && commandName !== 'help') {
    const all = [...NOW, ...NEXT]
    const cmd = all.find(c => c.name === commandName)

    if (!cmd) {
      console.log(chalk.red(`\n  Unknown command: ${commandName}\n`))
      console.log(chalk.dim('  Run ') + chalk.white('localenv help') + chalk.dim(' for all commands.\n'))
      return
    }

    const detail = DETAIL[commandName]
    const isNext = NEXT.find(c => c.name === commandName)

    console.log()
    console.log(
      '  ' + chalk.white(cmd.name) +
      (isNext ? chalk.dim(' · coming in v0.2') : '') +
      chalk.dim(` — ${cmd.desc}`)
    )
    console.log()
    console.log(chalk.dim('  Usage:'))
    console.log('  ' + chalk.hex('#c8f064')(cmd.usage))
    console.log()

    if (detail) {
      console.log(chalk.dim('  Details:'))
      detail.details.forEach(d => {
        console.log(chalk.dim('  · ') + d)
      })
      console.log()
      console.log(chalk.dim('  Example:'))
      detail.example.forEach(line => {
        if (line.startsWith('$')) {
          console.log('  ' + chalk.hex('#64c8f0')(line))
        } else if (line === '') {
          console.log()
        } else {
          console.log(chalk.dim('  ' + line))
        }
      })
    } else {
      console.log(chalk.dim('  This command is coming in v0.2.'))
      console.log(chalk.dim('  Follow the build at ') + chalk.white('localenv.com'))
    }

    console.log()
    return
  }

  // General help
  showBanner()

  console.log(chalk.dim('  Available now:\n'))
  NOW.forEach(cmd => {
    console.log(
      '  ' +
      chalk.white(cmd.name.padEnd(10)) +
      chalk.dim(cmd.desc)
    )
  })

  console.log()
  console.log(chalk.dim('  Coming in v0.2:\n'))
  NEXT.forEach(cmd => {
    console.log(
      '  ' +
      chalk.dim(cmd.name.padEnd(10)) +
      chalk.dim(cmd.desc)
    )
  })

  console.log()
  console.log(chalk.dim('  Convention:'))
  console.log(
    chalk.dim('  · ') +
    chalk.white('PORT=') +
    chalk.dim(' in .env is the source of truth for ports')
  )
  console.log(
    chalk.dim('  · ') +
    chalk.white('$PORT') +
    chalk.dim(' in startCommand gets substituted at runtime')
  )
  console.log(
    chalk.dim('  · ') +
    chalk.white('.localenv.json') +
    chalk.dim(' is safe to commit — no secrets')
  )

  console.log()
  console.log(
    chalk.dim('  Run ') +
    chalk.white('localenv help <command>') +
    chalk.dim(' for details.\n')
  )
}