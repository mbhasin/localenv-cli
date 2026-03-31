/**
 * registry.js — ~/.localenv/localenv.json
 *
 * Global project registry. Tracks every project initialised with
 * `localenv init`. Stable key is `id` (from .localenv.json), so
 * the entry survives the project folder being moved or renamed.
 *
 * Registry shape:
 * {
 *   "version": "1",
 *   "projects": [
 *     {
 *       "id": "a3f9c2e1",
 *       "name": "my-app",
 *       "path": "/Users/you/src/my-app",
 *       "registeredAt": "2025-01-01T00:00:00.000Z",
 *       "updatedAt": "2025-01-01T00:00:00.000Z"
 *     }
 *   ]
 * }
 */

import fs from 'fs'
import path from 'path'
import os from 'os'

const REGISTRY_DIR = path.join(os.homedir(), '.localenv')
const REGISTRY_FILE = path.join(REGISTRY_DIR, 'localenv.json')

function ensureRegistryDir() {
  if (!fs.existsSync(REGISTRY_DIR)) {
    fs.mkdirSync(REGISTRY_DIR, { recursive: true })
  }
}

export function readRegistry() {
  try {
    ensureRegistryDir()
    if (!fs.existsSync(REGISTRY_FILE)) {
      return { version: '1', projects: [] }
    }
    const parsed = JSON.parse(fs.readFileSync(REGISTRY_FILE, 'utf-8'))
    return {
      version: parsed.version || '1',
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
    }
  } catch {
    return { version: '1', projects: [] }
  }
}

function writeRegistry(registry) {
  ensureRegistryDir()
  const tmp = REGISTRY_FILE + '.tmp'
  fs.writeFileSync(tmp, JSON.stringify(registry, null, 2), 'utf-8')
  fs.renameSync(tmp, REGISTRY_FILE)
}

/**
 * Register or update a project in the global registry.
 *
 * Match priority:
 *   1. id match  — project was moved to a new path, update the path
 *   2. path match — legacy entry has no id yet, backfill it
 *   3. no match  — brand new entry
 *
 * @param {string} projectPath - Absolute path to the project root
 * @param {string} projectName - Display name from .localenv.json
 * @param {string} projectId   - Stable id from .localenv.json
 * @returns {{ registered: boolean, updated: boolean, pathChanged: boolean }}
 */
export function registerProject(projectPath, projectName, projectId) {
  const registry = readRegistry()
  const now = new Date().toISOString()

  // 1. Match by id — handles project folder being moved/renamed
  const byId = registry.projects.findIndex(p => p.id === projectId)
  if (byId !== -1) {
    const existing = registry.projects[byId]
    const pathChanged = existing.path !== projectPath

    existing.name = projectName
    existing.path = projectPath
    existing.updatedAt = now

    writeRegistry(registry)
    return { registered: false, updated: true, pathChanged }
  }

  // 2. Match by path — backfill id for pre-id legacy entries
  const byPath = registry.projects.findIndex(p => p.path === projectPath)
  if (byPath !== -1) {
    registry.projects[byPath].id = projectId
    registry.projects[byPath].name = projectName
    registry.projects[byPath].updatedAt = now

    writeRegistry(registry)
    return { registered: false, updated: true, pathChanged: false }
  }

  // 3. New project
  registry.projects.push({
    id: projectId,
    name: projectName,
    path: projectPath,
    registeredAt: now,
    updatedAt: now,
  })

  writeRegistry(registry)
  return { registered: true, updated: false, pathChanged: false }
}

/**
 * Remove a project by id. Falls back to path for legacy entries.
 */
export function unregisterProject({ id, path: projectPath } = {}) {
  const registry = readRegistry()
  const before = registry.projects.length

  registry.projects = registry.projects.filter(p => {
    if (id && p.id === id) return false
    if (!id && projectPath && p.path === projectPath) return false
    return true
  })

  if (registry.projects.length < before) {
    writeRegistry(registry)
    return true
  }
  return false
}

/**
 * Return all registered projects.
 * skipStale: filter out entries whose path no longer exists on disk.
 */
export function listProjects({ skipStale = false } = {}) {
  const { projects } = readRegistry()
  if (!skipStale) return projects
  return projects.filter(p => fs.existsSync(p.path))
}

export function registryPath() {
  return REGISTRY_FILE
}