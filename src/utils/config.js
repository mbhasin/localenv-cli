import fs from 'fs'
import path from 'path'
import { randomBytes } from "crypto";

const CONFIG_FILE = '.localenv.json'
const RUNTIME_FILE = '.localenv.runtime.json'
const GITIGNORE_ENTRIES = [
  '.localenv.runtime.json',
  '.localenv.vault',
]

export function configExists(dir = process.cwd()) {
  return fs.existsSync(path.join(dir, CONFIG_FILE))
}

export function readConfig(dir = process.cwd()) {
  const configPath = path.join(dir, CONFIG_FILE)
  if (!fs.existsSync(configPath)) return null
  return JSON.parse(fs.readFileSync(configPath, 'utf-8'))
}

export function writeConfig(config, dir = process.cwd()) {
  const configPath = path.join(dir, CONFIG_FILE)
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2))
  updateGitignore(dir)
  return configPath
}

export function readRuntime(dir = process.cwd()) {
  const runtimePath = path.join(dir, RUNTIME_FILE)
  if (!fs.existsSync(runtimePath)) return {}
  return JSON.parse(fs.readFileSync(runtimePath, 'utf-8'))
}

export function writeRuntime(state, dir = process.cwd()) {
  const runtimePath = path.join(dir, RUNTIME_FILE)
  fs.writeFileSync(runtimePath, JSON.stringify(state, null, 2))
}

// Generate a short stable id — 8 hex chars, enough to be unique locally
function generateProjectId() {
  return randomBytes(4).toString('hex')
}

export function buildConfig({ name, splitView = true, services, id }) {
  return {
    // Preserve existing id if re-initialising, otherwise mint a new one.
    // This is the stable key used by the global registry — survives renames
    // and path moves as long as the .localenv.json file travels with the project.
    id: id || generateProjectId(),
    name,
    version: "0.1.0",
    created: new Date().toISOString(),
    splitView,
    services,
  };
}

export function buildService({ id, name, type, workingDir, startCommand, port, envFile }) {
  return {
    id: id || name.toLowerCase().replace(/\s+/g, '-'),
    name,
    type,
    workingDir,
    startCommand,
    port: port || null,
    dependsOn: [],
    env: '.env',
  }
}

export function detectPortConflicts(services) {
  const portMap = {}
  const conflicts = []

  for (const service of services) {
    if (!service.port) continue
    if (portMap[service.port]) {
      conflicts.push({
        port: service.port,
        services: [portMap[service.port], service.name],
      })
    } else {
      portMap[service.port] = service.name
    }
  }

  return conflicts
}

function updateGitignore(dir) {
  const gitignorePath = path.join(dir, '.gitignore')
  let content = ''

  if (fs.existsSync(gitignorePath)) {
    content = fs.readFileSync(gitignorePath, 'utf-8')
  }

  const missing = GITIGNORE_ENTRIES.filter(e => !content.includes(e))
  if (missing.length === 0) return

  const addition = '\n# localenv\n' + missing.join('\n') + '\n'
  fs.appendFileSync(gitignorePath, addition)
}