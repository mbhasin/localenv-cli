import chalk from 'chalk'
import inquirer from 'inquirer'
import { spawn } from 'child_process'
import path from 'path'
import { readConfig, writeRuntime, readRuntime } from '../utils/config.js'
import { readPort } from '../utils/env.js'
import { checkPortConflicts, freePort, waitForPortFree } from '../utils/ports.js'
import { isIterm2Running, openSplitView } from '../utils/iterm.js'
import { showBanner } from '../utils/ascii.js'

const COLORS = [
  '#c8f064',
  '#64c8f0',
  '#f064a0',
  '#f0a864',
  '#a064f0',
  '#64f0a8',
]

export async function startCommand(serviceName) {
  showBanner()
  const cwd = process.cwd()
  const config = readConfig(cwd)

  if (!config) {
    console.log(chalk.red('\n  No .localenv.json found.'))
    console.log(chalk.dim('  Run ') + chalk.white('localenv init') + chalk.dim(' first.\n'))
    process.exit(1)
  }

  // Filter to specific service or all
  let services = config.services
  if (serviceName) {
    services = services.filter(s => s.id === serviceName || s.name === serviceName)
    if (services.length === 0) {
      console.log(chalk.red(`\n  Service "${serviceName}" not found.\n`))
      process.exit(1)
    }
  }

  // Resolve ports from .env
  services = services.map(s => ({
    ...s,
    port: readPort(s.workingDir) || s.port,
  }))

  // Validate ports
  const missingPort = services.filter(s => !s.port)
  if (missingPort.length > 0) {
    console.log(chalk.red('\n  ✗ Cannot start — missing PORT:\n'))
    missingPort.forEach(s => {
      console.log(
        chalk.red(`    ${s.name}`) +
        chalk.dim(` — add PORT= to ${path.join(s.workingDir, '.env')}`)
      )
    })
    console.log()
    process.exit(1)
  }

  // Resolve $PORT in start commands
  services = services.map(s => ({
    ...s,
    resolvedCommand: s.startCommand.replace(/\$PORT/g, s.port),
  }))

  console.log(
    chalk.dim('\n  Starting ') +
    chalk.white(config.name) +
    chalk.dim('...\n')
  )

  // Check port conflicts
  const conflicts = await checkPortConflicts(services)

  if (conflicts.length > 0) {
    console.log(chalk.yellow('  Ports already in use:\n'))
    conflicts.forEach(c => {
      console.log(
        '  ' +
        chalk.white(`:${c.port}`) +
        chalk.dim(' — ') +
        chalk.yellow(c.processName) +
        chalk.dim(` (pid ${c.pid})`) +
        chalk.dim(` ← needed by ${c.service}`)
      )
    })
    console.log()

    const { shouldFree } = await inquirer.prompt([{
      type: 'confirm',
      name: 'shouldFree',
      message: `Free ${conflicts.length} port${conflicts.length > 1 ? 's' : ''} and restart?`,
      default: true,
    }])

    if (!shouldFree) {
      console.log(chalk.dim('\n  Aborted.\n'))
      process.exit(0)
    }

    console.log()
    for (const conflict of conflicts) {
      const freed = freePort(conflict)
      if (freed) {
        process.stdout.write(
          '  ' + chalk.hex('#c8f064')('✓') +
          chalk.dim(` freed :${conflict.port} (killed ${conflict.processName}) — waiting...`)
        )
        const released = await waitForPortFree(conflict.port, 6000)
        if (released) {
          process.stdout.write(chalk.dim(' ready\n'))
        } else {
          process.stdout.write(chalk.yellow(' timeout\n'))
        }
      } else {
        console.log(
          '  ' + chalk.red('✗') +
          chalk.dim(` could not free :${conflict.port}`)
        )
      }
    }

    console.log()
  }

  const sorted = sortByDependencies(services)

  // Split view mode — open iTerm2 panes, each owns its service
  if (config.splitView && sorted.length > 1 && isIterm2Running()) {
    console.log(chalk.dim('  Opening split view...\n'))

    sorted.forEach((s, i) => {
      const color = COLORS[i % COLORS.length]
      console.log(
        chalk.hex(color)(`  [${s.name}]`) +
        chalk.dim(` :${s.port} → ${s.resolvedCommand}`)
      )
    })

    console.log()

    const opened = openSplitView(sorted)

    if (opened) {
      console.log(
        '  ' + chalk.hex('#c8f064')('✓') +
        chalk.dim(` ${sorted.length} panes opened`) +
        chalk.dim(' — close a pane to stop that service\n')
      )
      // Exit cleanly — panes own their processes now
      process.exit(0)
    } else {
      console.log(chalk.yellow('  Could not open split view — falling back to inline mode\n'))
      await startInline(sorted, cwd)
    }

  } else {
    // Inline mode — no split view, stream logs here
    await startInline(sorted, cwd)
  }
}

// Inline mode — original behavior, logs stream in current terminal
async function startInline(services, cwd) {
  const processes = {}
  const runtime = {}

  process.on('SIGINT', async () => {
    console.log(chalk.dim('\n\n  Stopping all services...\n'))
    for (const child of Object.values(processes)) {
      try { child.kill('SIGTERM') } catch {}
    }
    await sleep(2000)
    for (const child of Object.values(processes)) {
      try { child.kill('SIGKILL') } catch {}
    }
    writeRuntime({}, cwd)
    process.exit(0)
  })

  for (const service of services) {
    const color = COLORS[services.indexOf(service) % COLORS.length]
    const prefix = chalk.hex(color)(`  [${service.name}]`)

    console.log(
      prefix +
      chalk.dim(` starting on port `) +
      chalk.white(service.port) +
      chalk.dim(` → ${service.resolvedCommand}`)
    )

    const child = spawn(service.resolvedCommand, {
      cwd: service.workingDir,
      env: { ...process.env, PORT: String(service.port), FORCE_COLOR: '1' },
      shell: true,
    })

    processes[service.id] = child
    runtime[service.id] = {
      pid: child.pid,
      port: service.port,
      startedAt: new Date().toISOString(),
      isRunning: true,
    }

    child.stdout.on('data', (data) => {
      data.toString().split('\n').filter(Boolean).forEach(line => {
        console.log(prefix + ' ' + line)
      })
    })

    child.stderr.on('data', (data) => {
      data.toString().split('\n').filter(Boolean).forEach(line => {
        console.log(prefix + ' ' + chalk.dim(line))
      })
    })

    child.on('exit', (code) => {
      if (code !== null && code !== 0) {
        console.log(prefix + chalk.red(` exited with code ${code}`))
      }
      if (runtime[service.id]) runtime[service.id].isRunning = false
      writeRuntime(runtime, cwd)
    })

    child.on('error', (err) => {
      console.log(prefix + chalk.red(` error: ${err.message}`))
    })

    if (service.dependsOn?.length > 0) await sleep(1500)
  }

  writeRuntime(runtime, cwd)

  console.log(
    '\n  ' + chalk.hex('#c8f064')('✓') +
    chalk.dim(` ${services.length} service${services.length > 1 ? 's' : ''} started`) +
    chalk.dim(' — press ctrl+c to stop all\n')
  )
}

function sortByDependencies(services) {
  const sorted = []
  const visited = new Set()

  function visit(service) {
    if (visited.has(service.id)) return
    visited.add(service.id)
    service.dependsOn?.forEach(depId => {
      const dep = services.find(s => s.id === depId || s.name === depId)
      if (dep) visit(dep)
    })
    sorted.push(service)
  }

  services.forEach(visit)
  return sorted
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}