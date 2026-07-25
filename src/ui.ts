import chalk from 'chalk'
import {printTable} from '@oclif/table'

// Windows terminals outside Windows Terminal often cannot render these glyphs.
const richGlyphs = process.platform !== 'win32' || Boolean(process.env.WT_SESSION)

const symbols = {
  success: richGlyphs ? '✔' : 'v',
  error: richGlyphs ? '✖' : 'x',
  warning: richGlyphs ? '⚠' : '!',
  info: richGlyphs ? 'ℹ' : 'i',
  arrow: richGlyphs ? '→' : '->',
}

export function success(message: string): string {
  return `${chalk.green(symbols.success)} ${message}`
}

export function error(message: string): string {
  return `${chalk.red(symbols.error)} ${message}`
}

export function warning(message: string): string {
  return `${chalk.yellow(symbols.warning)} ${message}`
}

export function info(message: string): string {
  return `${chalk.cyan(symbols.info)} ${message}`
}

/** A dimmed follow-up line telling the user what to do next. */
export function hint(message: string): string {
  return chalk.dim(`  ${symbols.arrow} ${message}`)
}

/** Highlights a command the user is meant to run. */
export function cmd(command: string): string {
  return chalk.cyan(command)
}

/** Highlights a value the user supplied or chose, such as a service name. */
export function value(text: string): string {
  return chalk.bold(text)
}

function formatCell(cellValue: unknown): string {
  if (cellValue === null || cellValue === undefined) {
    return ''
  }
  if (typeof cellValue === 'object') {
    return JSON.stringify(cellValue)
  }
  return String(cellValue)
}

/**
 * Renders an array of API records as a table without assuming which fields
 * it contains — the columns are whichever keys are present on the first row.
 * Used for endpoints whose response shape isn't fixed enough to hard-code a
 * column list against.
 */
export function printRecords(records: Record<string, unknown>[]): void {
  const columns = [...new Set(records.flatMap((record) => Object.keys(record)))]
  const data = records.map((record) => {
    const row: Record<string, string> = {}
    for (const column of columns) {
      row[column] = formatCell(record[column])
    }
    return row
  })
  printTable({data, columns})
}

/**
 * Renders a single API record as Field/Value rows. Preferred over
 * `printRecords` for one object with many fields, which would otherwise
 * produce one very wide, mostly-empty table.
 */
export function printRecord(record: Record<string, unknown>): void {
  const data = Object.entries(record).map(([Field, val]) => ({Field, Value: formatCell(val)}))
  printTable({data, columns: ['Field', 'Value']})
}
