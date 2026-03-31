import fs from 'fs'
import path from 'path'

const STACK_SIGNATURES = [
  {
    type: 'php',
    label: 'PHP / Laravel',
    color: '#8892be',
    files: ['artisan'],
    startCommand: 'php artisan serve --port $PORT',
    port: 8000,
  },
  {
    type: 'node',
    label: 'Node.js',
    color: '#68a063',
    files: ['package.json'],
    startCommand: 'npm start',
    port: 3000,
  },
  {
    type: 'ruby',
    label: 'Ruby on Rails',
    color: '#cc0000',
    files: ['Gemfile'],
    startCommand: 'bundle exec rails server -p $PORT',
    port: 3000,
  },
  {
    type: 'python',
    label: 'Python',
    color: '#3776ab',
    files: ['requirements.txt', 'pyproject.toml', 'setup.py'],
    startCommand: 'python manage.py runserver 0.0.0.0:$PORT',
    port: 8000,
  },
  {
    type: 'go',
    label: 'Go',
    color: '#00acd7',
    files: ['go.mod'],
    startCommand: 'go run .',
    port: 8080,
  },
  {
    type: 'rust',
    label: 'Rust',
    color: '#ce422b',
    files: ['Cargo.toml'],
    startCommand: 'cargo run',
    port: 8080,
  },
]

const IGNORE_DIRS = [
  'node_modules', 'vendor', 'dist', 'build', '.git',
  'coverage', '__pycache__', '.next', '.nuxt',
  'testing', 'tests', '__tests__', 'test',
  'docs', 'documentation', 'scripts', 'tools',
]

// Read package.json and return scripts + dependencies
function readPackageJson(dir) {
  const pkgPath = path.join(dir, 'package.json')
  if (!fs.existsSync(pkgPath)) return null
  try {
    return JSON.parse(fs.readFileSync(pkgPath, 'utf-8'))
  } catch {
    return null
  }
}

// Detect the best startCommand for a node project
function resolveNodeStartCommand(dir) {
  const pkg = readPackageJson(dir)
  if (!pkg) return 'npm start'

  const deps = {
    ...pkg.dependencies,
    ...pkg.devDependencies,
  }
  const scripts = pkg.scripts || {}

  // Vite
  if (deps.vite) {
    const script = scripts.dev ? 'dev' : scripts.start ? 'start' : 'dev'
    return `npm run ${script} -- --port $PORT`
  }

  // webpack-dev-server
  if (deps['webpack-dev-server'] || deps['@webpack-cli/serve']) {
    const script = scripts.dev ? 'dev' : 'start'
    return `npm run ${script} -- --port $PORT`
  }

  // Next.js
  if (deps.next) {
    const script = scripts.dev ? 'dev' : 'start'
    return `npm run ${script} -- --port $PORT`
  }

  // Nest.js / Express / generic — use PORT env var convention
  if (scripts.dev) return 'npm run dev'
  if (scripts.start) return 'npm start'

  return 'npm start'
}

// Returns { stack, matches, ambiguous }
export function detectStack(dir = process.cwd()) {
  const matches = []

  for (const stack of STACK_SIGNATURES) {
    const found = stack.files.some(f =>
      fs.existsSync(path.join(dir, f))
    )
    if (found) {
      // For node — resolve the actual start command
      if (stack.type === 'node') {
        matches.push({
          ...stack,
          startCommand: resolveNodeStartCommand(dir),
        })
      } else {
        matches.push(stack)
      }
    }
  }

  if (matches.length === 0) return null
  return {
    stack: matches[0],
    matches,
    ambiguous: matches.length > 1,
  }
}

export function detectSubprojects(dir = process.cwd()) {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  const subprojects = []

  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    if (entry.name.startsWith('.')) continue
    if (IGNORE_DIRS.includes(entry.name.toLowerCase())) continue

    const subdir = path.join(dir, entry.name)
    const result = detectStack(subdir)

    if (result) {
      subprojects.push({
        name: entry.name,
        path: subdir,
        stack: result.stack,
        matches: result.matches,
        ambiguous: result.ambiguous,
      })
    }
  }

  return subprojects
}