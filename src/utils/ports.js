import { execSync } from 'child_process'
import net from 'net'

// Find ALL PIDs owning a port — defined first, used by isPortInUse
export function findAllPortOwners(port) {
  const pids = new Set()

  try {
    if (process.platform === 'win32') {
      const result = execSync(
        `netstat -ano | findstr :${port}`,
        { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'ignore'] }
      )
      for (const line of result.trim().split('\n')) {
        const parts = line.trim().split(/\s+/)
        if (parts[1]?.includes(`:${port}`)) {
          const pid = parseInt(parts[parts.length - 1])
          if (!isNaN(pid)) pids.add(pid)
        }
      }
    } else {
      // Method 1: lsof -ti
      try {
        const r1 = execSync(`lsof -ti :${port}`, {
          encoding: 'utf-8', stdio: ['pipe', 'pipe', 'ignore']
        })
        r1.trim().split('\n').forEach(p => {
          const pid = parseInt(p)
          if (!isNaN(pid)) pids.add(pid)
        })
      } catch {}

      // Method 2: lsof -i TCP:PORT -t (catches Vite / 0.0.0.0 bindings)
      try {
        const r2 = execSync(`lsof -i TCP:${port} -t`, {
          encoding: 'utf-8', stdio: ['pipe', 'pipe', 'ignore']
        })
        r2.trim().split('\n').forEach(p => {
          const pid = parseInt(p)
          if (!isNaN(pid)) pids.add(pid)
        })
      } catch {}
    }
  } catch {}

  return [...pids]
}

// Find first PID owning a port
export function findPortOwner(port) {
  const pids = findAllPortOwners(port)
  return pids.length > 0 ? pids[0] : null
}

// Check if a port is in use
// Uses lsof first (catches Vite 0.0.0.0 bindings), falls back to net
export function isPortInUse(port) {
  return new Promise((resolve) => {
    // lsof is most reliable on macOS — catches all binding addresses
    const pids = findAllPortOwners(port)
    if (pids.length > 0) return resolve(true)

    // Fallback — try to bind on 0.0.0.0
    const server = net.createServer()
    server.once('error', () => resolve(true))
    server.once('listening', () => {
      server.close()
      resolve(false)
    })
    server.listen(port, '0.0.0.0')
  })
}

// Get process name from PID
export function getProcessName(pid) {
  try {
    if (process.platform === 'win32') {
      const result = execSync(
        `tasklist /fi "PID eq ${pid}" /fo csv /nh`,
        { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'ignore'] }
      )
      return result.split(',')[0]?.replace(/"/g, '') || 'unknown'
    } else {
      const result = execSync(
        `ps -p ${pid} -o comm=`,
        { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'ignore'] }
      )
      return result.trim() || 'unknown'
    }
  } catch {}
  return 'unknown'
}

// Kill a process by PID
export function killProcess(pid) {
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' })
    } else {
      try { process.kill(pid, 'SIGTERM') } catch {}
      setTimeout(() => {
        try { process.kill(pid, 'SIGKILL') } catch {}
      }, 1500)
    }
    return true
  } catch {
    return false
  }
}

// Check all ports and return conflicts
export async function checkPortConflicts(services) {
  const conflicts = []

  for (const service of services) {
    if (!service.port) continue

    const inUse = await isPortInUse(service.port)
    if (inUse) {
      const pids = findAllPortOwners(service.port)
      const pid = pids[0] || null
      const name = pid ? getProcessName(pid) : 'unknown'
      conflicts.push({
        service: service.name,
        port: service.port,
        pid,
        allPids: pids,
        processName: name,
      })
    }
  }

  return conflicts
}

// Free all conflicting ports — kills ALL owners
export function freePort(conflict) {
  if (!conflict.allPids?.length && !conflict.pid) return false

  const pids = conflict.allPids?.length ? conflict.allPids : [conflict.pid]
  let anyKilled = false

  for (const pid of pids) {
    if (killProcess(pid)) anyKilled = true
  }

  return anyKilled
}

// Wait for a port to be free — polls until available or timeout
export async function waitForPortFree(port, timeoutMs = 5000) {
  const interval = 200
  const maxAttempts = timeoutMs / interval

  for (let i = 0; i < maxAttempts; i++) {
    const pids = findAllPortOwners(port)
    if (pids.length === 0) return true
    await new Promise(resolve => setTimeout(resolve, interval))
  }
  return false
}