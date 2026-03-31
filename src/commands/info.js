import chalk from 'chalk'
import path from 'path'
import fs from 'fs'
import { readConfig } from '../utils/config.js'

const COLORS = [
  '#c8f064',
  '#64c8f0',
  '#f064a0',
  '#f0a864',
  '#a064f0',
  '#64f0a8',
]

function findRootConfig(dir) {
  // Check current dir first
  const local = path.join(dir, '.localenv.json')
  if (fs.existsSync(local)) return { config: readConfig(dir), dir }

  // Check parent
  const parent = path.dirname(dir)
  if (parent === dir) return null
  const parentConfig = path.join(parent, '.localenv.json')
  if (fs.existsSync(parentConfig)) return { config: readConfig(parent), dir: parent }

  return null
}

export function infoCommand() {
  const cwd = process.cwd()
  const found = findRootConfig(cwd)

  if (!found) {
    console.log(chalk.red('\n  No .localenv.json found.'))
    console.log(chalk.dim('  Run ') + chalk.white('localenv init') + chalk.dim(' first.\n'))
    return
  }

  const { config, dir } = found
  const isChild = dir !== cwd
  const currentDirName = path.basename(cwd)

  // If in child directory — show just this service
  if (isChild) {
    const service = config.services.find(s =>
      s.workingDir === cwd ||
      path.basename(s.workingDir) === currentDirName
    )

    if (!service) {
      console.log(chalk.dim('\n  Current directory is not a registered service.'))
      console.log(chalk.dim(`  Run from ${dir} to see full project.\n`))
      return
    }

    console.log()
    console.log(
      chalk.dim('  part of ') +
      chalk.white(config.name)
    )
    console.log()
    renderService(service, true, true)
    console.log()
    return
  }

  // Root — show full tree
  console.log()
  console.log(
    '  ' +
    chalk.white(config.name) +
    chalk.dim(` · ${config.services.length} service${config.services.length > 1 ? 's' : ''}`) +
    (config.splitView ? chalk.dim(' · split view') : '')
  )
  console.log()

  const total = config.services.length
  config.services.forEach((service, i) => {
    const isLast = i === total - 1
    renderService(service, isLast, false, i)
    // Add spacing between services except after last
    if (!isLast) console.log(chalk.dim('  │'))
  })

  console.log()
  console.log(
    chalk.dim('  .localenv.json') +
    chalk.dim(' · ') +
    chalk.dim(dir)
  )
  console.log()
}

function renderService(service, isLast, solo, index = 0) {
  const color = COLORS[index % COLORS.length]
  const prefix = solo ? '' : (isLast ? '  └── ' : '  ├── ')
  const childPrefix = solo ? '  ' : (isLast ? '       ' : '  │    ')

  console.log(
    chalk.dim(prefix) +
    chalk.hex(color)(service.name)
  )

  const fields = [
    { key: 'type', value: service.type },
    { key: 'port', value: service.port || chalk.yellow('not set') },
    { key: 'cmd ', value: service.startCommand },
    { key: 'dir ', value: shortenPath(service.workingDir) },
  ]

  if (service.dependsOn?.length > 0) {
    fields.push({ key: 'deps', value: service.dependsOn.join(', ') })
  }

  fields.forEach((field, i) => {
    const isLastField = i === fields.length - 1
    const branch = isLastField ? '└── ' : '├── '
    console.log(
      chalk.dim(childPrefix + branch) +
      chalk.dim(field.key + ':  ') +
      chalk.white(field.value)
    )
  })


}

function shortenPath(p) {
  const home = process.env.HOME || ''
  return p.replace(home, '~')
}