import { execSync } from 'child_process'
import chalk from 'chalk'
import https from 'https'
import fs from 'fs'
import path from 'path'
import os from 'os'

// Detect if running via npx
export function isRunningViaNpx() {
  return process.env.npm_execpath?.includes('npx') ||
    process.env.npm_lifecycle_script?.includes('npx') ||
    process.argv[1]?.includes('_npx') ||
    process.argv[1]?.includes('.cache/node_modules') ||
    process.argv[1]?.includes('npm/9') ||
    process.env._?.includes('npx')
}

// Check if installed globally
export function isInstalledGlobally() {
  try {
    const result = execSync('npm list -g localenv-cli --depth=0 2>/dev/null', {
      encoding: 'utf-8',
      stdio: ['pipe', 'pipe', 'ignore'],
    })
    return result.includes('localenv-cli')
  } catch {
    return false
  }
}

// Show install nudge if running via npx — ask to install now
export async function showInstallNudge() {
  if (!isRunningViaNpx()) return
  if (isInstalledGlobally()) return

  const { default: inquirer } = await import('inquirer')

  const { install } = await inquirer.prompt([{
    type: 'confirm',
    name: 'install',
    message: 'Install localenv globally for faster access?',
    default: true,
  }])

  if (install) {
    console.log(chalk.dim('\n  Installing...\n'))
    try {
      execSync('npm install -g localenv-cli', { stdio: 'inherit' })
      console.log(
        '\n  ' + chalk.hex('#c8f064')('✓') +
        chalk.white(' Installed globally') +
        chalk.dim(' — just type: localenv\n')
      )
    } catch {
      console.log(chalk.dim('\n  Install failed — run manually:'))
      console.log(chalk.white('  npm install -g localenv-cli\n'))
    }
  } else {
    console.log(
      chalk.dim('\n  To install later: ') +
      chalk.white('npm install -g localenv-cli\n')
    )
  }
}

// Cache file for version check — don't hammer npm registry
const CACHE_FILE = path.join(os.tmpdir(), '.localenv-version-check')
const CACHE_TTL = 1000 * 60 * 60 * 24 // 24 hours

function readCache() {
  try {
    if (!fs.existsSync(CACHE_FILE)) return null
    const stat = fs.statSync(CACHE_FILE)
    if (Date.now() - stat.mtimeMs > CACHE_TTL) return null
    return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf-8'))
  } catch {
    return null
  }
}

function writeCache(data) {
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(data), 'utf-8')
  } catch {}
}

// Fetch latest version from npm registry
function fetchLatestVersion() {
  return new Promise((resolve) => {
    const req = https.get(
      'https://registry.npmjs.org/localenv-cli/latest',
      { timeout: 3000 },
      (res) => {
        let data = ''
        res.on('data', chunk => data += chunk)
        res.on('end', () => {
          try {
            resolve(JSON.parse(data).version)
          } catch {
            resolve(null)
          }
        })
      }
    )
    req.on('error', () => resolve(null))
    req.on('timeout', () => { req.destroy(); resolve(null) })
  })
}

function compareVersions(a, b) {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    if (pa[i] > pb[i]) return 1
    if (pa[i] < pb[i]) return -1
  }
  return 0
}

// Show update nudge from cache only — zero latency
// Cache is populated by backgroundCheckForUpdates
export async function showUpdateNudge(currentVersion) {
  try {
    const cached = readCache()
    if (!cached?.version) return

    if (compareVersions(cached.version, currentVersion) > 0) {
      const { default: inquirer } = await import('inquirer')

      const { update } = await inquirer.prompt([{
        type: 'confirm',
        name: 'update',
        message: `Update localenv to ${cached.version}?`,
        default: true,
      }])

      if (update) {
        console.log(chalk.dim("\n  Updating...\n"));
        try {
          execSync("npm install -g localenv-cli", { stdio: "inherit" });
          console.log(
            "\n  " +
              chalk.hex("#c8f064")("✓") +
              chalk.white(` Updated to ${cached.version}`) +
              chalk.dim(" — restart to apply\n"),
          );
          // Clear cache after update
          try {
            fs.unlinkSync(CACHE_FILE);
          } catch {}
          process.exit(0);
        } catch {
          console.log(chalk.dim("\n  Update failed — run manually:"));
          console.log(chalk.white("  npm install -g localenv-cli\n"));
        }
      } else {
        console.log(
          chalk.dim(
            `\n  Skipping update. Run npm install -g localenv-cli to update manually.\n`,
          ),
        );
        // give them a moment to read it, then continue
        await new Promise((r) => setTimeout(r, 800));
      }
    }
  } catch {}
}

// Background check — fetches latest version and caches it
// Called async on startup, never blocks
export async function checkForUpdates(currentVersion) {
  try {
    const cached = readCache()
    if (cached?.version) return // cache still valid, nothing to do

    const latest = await fetchLatestVersion()
    if (latest) writeCache({ version: latest })
  } catch {}
}