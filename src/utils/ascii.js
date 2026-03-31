import chalk from 'chalk'

const BANNER = `
  ██╗      ██████╗  ██████╗ █████╗ ██╗     ███████╗███╗   ██╗██╗   ██╗
  ██║     ██╔═══██╗██╔════╝██╔══██╗██║     ██╔════╝████╗  ██║██║   ██║
  ██║     ██║   ██║██║     ███████║██║     █████╗  ██╔██╗ ██║██║   ██║
  ██║     ██║   ██║██║     ██╔══██║██║     ██╔══╝  ██║╚██╗██║╚██╗ ██╔╝
  ███████╗╚██████╔╝╚██████╗██║  ██║███████╗███████╗██║ ╚████║ ╚████╔╝
  ╚══════╝ ╚═════╝  ╚═════╝╚═╝  ╚═╝╚══════╝╚══════╝╚═╝  ╚═══╝  ╚═══╝
`

export function showBanner() {
  console.log(chalk.hex('#c8f064')(BANNER))
  console.log(
    '  ' + chalk.dim('your environment follows you') +
    '  ' + chalk.dim('·') +
    '  ' + chalk.dim('localenv.com') +
    '\n'
  )
}

export function showVersion(version) {
  console.log(
    chalk.dim('  localenv ') +
    chalk.hex('#64c8f0')(version)
  )
}
