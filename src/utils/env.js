import fs from 'fs'
import path from 'path'

const ENV_FILES = ['.env', '.env.local', '.env.development']

// Find the first existing .env file in a directory
export function findEnvFile(dir = process.cwd()) {
  for (const file of ENV_FILES) {
    const envPath = path.join(dir, file)
    if (fs.existsSync(envPath)) return envPath
  }
  return null
}

// Parse a .env file into key/value pairs
// Handles comments, quoted values, empty lines
export function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {}

  const content = fs.readFileSync(filePath, 'utf-8')
  const result = {}

  for (const line of content.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue

    const eqIndex = trimmed.indexOf('=')
    if (eqIndex === -1) continue

    const key = trimmed.slice(0, eqIndex).trim()
    let value = trimmed.slice(eqIndex + 1).trim()

    // Strip inline comments
    value = value.replace(/\s+#.*$/, '')

    // Strip quotes
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }

    result[key] = value
  }

  return result
}

// Read PORT from .env — localenv convention
export function readPort(dir = process.cwd()) {
  const envFile = findEnvFile(dir)
  if (!envFile) return null

  const vars = parseEnvFile(envFile)
  const port = vars['PORT']
  if (!port) return null

  const parsed = parseInt(port)
  return isNaN(parsed) ? null : parsed
}

// Read any env var from .env
export function readEnvVar(key, dir = process.cwd()) {
  const envFile = findEnvFile(dir)
  if (!envFile) return null

  const vars = parseEnvFile(envFile)
  return vars[key] || null
}

// Check if PORT is defined in .env
export function hasPort(dir = process.cwd()) {
  return readPort(dir) !== null
}

// Summarize what localenv cares about from .env
export function readServiceEnv(dir = process.cwd()) {
  const envFile = findEnvFile(dir)
  if (!envFile) return { found: false, file: null, port: null }

  const vars = parseEnvFile(envFile)
  const port = vars['PORT'] ? parseInt(vars['PORT']) : null

  return {
    found: true,
    file: path.basename(envFile),
    port,
    hasPort: port !== null,
  }
}
