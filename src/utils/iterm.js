import { execSync } from 'child_process'
import fs from 'fs'
import os from 'os'
import path from 'path'

export function isIterm2Running() {
  try {
    const result = execSync(
      `osascript -e 'tell application "System Events" to (name of processes) contains "iTerm2"'`,
      { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'ignore'] }
    )
    return result.trim() === 'true'
  } catch {
    return false
  }
}

function runAppleScript(script) {
  const tmpFile = path.join(os.tmpdir(), 'localenv-split.scpt')
  fs.writeFileSync(tmpFile, script, 'utf-8')
  try {
    execSync(`osascript "${tmpFile}"`, {
      stdio: ['pipe', 'pipe', 'pipe'],
      encoding: 'utf-8',
    })
    return true
  } catch (err) {
    console.error('AppleScript error:', err.stderr || err.message)
    return false
  } finally {
    try { fs.unlinkSync(tmpFile) } catch {}
  }
}

// Each pane owns its service directly
// No daemon, no logs command — just runs the start command
function paneCmd(service) {
  const cmd = service.resolvedCommand || service.startCommand
  return [
    `cd ${service.workingDir}`,
    `clear`,
    `echo '  ${service.name}'`,
    `echo '  ${service.type} · :${service.port}'`,
    `echo '  ──────────────────────────────────────'`,
    `echo ''`,
    cmd,
  ].join(' && ')
}

// Layout A:
// ┌────┬────┐
// │ A  │ B  │
// ├────┴────┤
// │    C    │
// └─────────┘
function buildScript(services) {
  const cmds = services.map(s => paneCmd(s))
  const [a, b, c, d] = cmds

  if (services.length === 1) {
    return `
tell application "iTerm2"
  activate
  tell current window
    create tab with default profile
    tell current session of current tab
      write text "${a}"
    end tell
  end tell
end tell`
  }

  if (services.length === 2) {
    return `
tell application "iTerm2"
  activate
  tell current window
    create tab with default profile
    set s1 to current session of current tab
    tell s1
      set s2 to (split vertically with default profile)
    end tell
    tell s1
      write text "${a}"
    end tell
    tell s2
      write text "${b}"
    end tell
  end tell
end tell`
  }

  if (services.length === 3) {
    return `
tell application "iTerm2"
  activate
  tell current window
    create tab with default profile
    set s1 to current session of current tab
    tell s1
      set s2 to (split vertically with default profile)
    end tell
    tell s2
      set s3 to (split horizontally with default profile)
    end tell
    tell s1
      write text "${a}"
    end tell
    tell s2
      write text "${b}"
    end tell
    tell s3
      write text "${c}"
    end tell
  end tell
end tell`
  }

  // 4 services
  return `
tell application "iTerm2"
  activate
  tell current window
    create tab with default profile
    set s1 to current session of current tab
    tell s1
      set s2 to (split vertically with default profile)
    end tell
    tell s1
      set s3 to (split horizontally with default profile)
    end tell
    tell s2
      set s4 to (split horizontally with default profile)
    end tell
    tell s1
      write text "${a}"
    end tell
    tell s2
      write text "${b}"
    end tell
    tell s3
      write text "${c}"
    end tell
    tell s4
      write text "${d}"
    end tell
  end tell
end tell`
}

export function openSplitView(services) {
  const script = buildScript(services)
  return runAppleScript(script)
}