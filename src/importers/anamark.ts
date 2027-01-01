import { centsToValue, mtof } from 'xen-dev-utils/conversion'
import { NEWLINE_TEST, NUMBER_OF_NOTES } from '@/constants'
import { TextImporter, type ImportResult } from '@/importers/base'

/**
 * Importer for AnaMark softsynth / VAZ Plus `.tun` files.
 */
export class AnaMarkImporter extends TextImporter {
  parseText(input: string, filename: string): ImportResult {
    const lines = input.split(NEWLINE_TEST)
    let name
    let atInfoSection = false
    for (let i = 0; i < lines.length; ++i) {
      if (lines[i].includes('[Info]')) {
        atInfoSection = true
      } else if (atInfoSection) {
        if (lines[i].trim().startsWith('Name')) {
          const regex = /"(.*?)"/g
          const match = lines[i].match(regex)
          if (match == null) {
            continue
          }
          name = match[0].replace(/"/g, '').replace(/\.tun/g, '')
        }
      }
    }
    if (name === undefined) {
      name = filename.slice(0, -4)
    }
    let firstLineIndex = lines.findIndex((line) => /^\s*\[Functional Tuning\]/i.test(line))
    if (firstLineIndex < 0) {
      return parseExactTuning(lines, name)
    } else {
      firstLineIndex += 1
    }
    const functionalLines = []
    for (let i = firstLineIndex; i < lines.length; ++i) {
      const noteNumber = i - firstLineIndex
      if (lines[i].includes('#=0')) {
        functionalLines.push(
          lines[i].substring(lines[i].indexOf('#=0') + 6, lines[i].length - 2).trim()
        )
      }
      if (lines[i].includes('#>')) {
        const m = (noteNumber + 1).toString()
        const prefix = 'note ' + m + '="#>-' + m
        const dePrefixed = lines[i].replace(prefix, '')
        functionalLines.push(dePrefixed.substring(3, dePrefixed.indexOf('~')).trim())
      }
    }

    const sourceLines: string[] = []
    functionalLines.forEach((line) => {
      if (!line.length) {
        return
      }
      sourceLines.push(line)
    })

    const result: ImportResult = { sourceText: sourceLines.join('\n'), name }

    // get base frequency and MIDI note
    for (let i = firstLineIndex + 1; i < lines.length; i++) {
      if (lines[i].includes('!')) {
        result.baseFrequency = parseFloat(
          lines[i].substring(lines[i].indexOf('!') + 2, lines[i].length - 2)
        )
        result.baseMidiNote = parseInt(
          lines[i].substring(0, lines[i].indexOf('!') - 2).replace('note ', '')
        )
      }
    }

    return result
  }
}

// AnaMark TUN section 3.6: v1 stores cents relative to BaseFreq, not to note 0.
function parseExactTuning(lines: string[], name: string): ImportResult {
  const start = lines.findIndex((line) => /^\s*\[Exact Tuning\]/i.test(line))
  if (start < 0) {
    throw new Error('Missing functional tuning')
  }

  let baseFrequency = mtof(0)
  const cents = Array.from({ length: NUMBER_OF_NOTES }, (_, i) => 100 * i)
  let highest = -1
  for (const line of lines.slice(start + 1)) {
    if (/^\s*\[/.test(line)) break
    const match = /^\s*(BaseFreq|note\s+(\d+))\s*=\s*([^;]*)/i.exec(line)
    if (!match) continue
    const value = Number(match[3])
    if (!match[3].trim() || !Number.isFinite(value)) {
      throw new Error('Invalid exact tuning value')
    }
    if (match[2] === undefined) {
      baseFrequency = value
    } else {
      const note = Number(match[2])
      if (note >= NUMBER_OF_NOTES) continue
      cents[note] = value
      highest = Math.max(highest, note)
    }
  }
  // Apply large offsets in octaves so the ratio alone cannot overflow or underflow.
  if (cents[0] !== 0) {
    baseFrequency = 2 ** (Math.log2(baseFrequency) + cents[0] / 1200)
  }
  if (highest < 0 || !Number.isFinite(baseFrequency) || baseFrequency <= 0) {
    throw new Error('Invalid exact tuning')
  }

  // In a short table the last entry is a period, starting with a repeat of note 0.
  if (highest > 0 && highest < cents.length - 1) {
    const period = cents[highest]
    for (let i = highest; i < cents.length; ++i) {
      cents[i] = cents[i - highest] + period
    }
  }

  // The scale already includes the base note, leaving 127 relative intervals.
  const intervals = cents.slice(1).map((c, i) => {
    // Validate the rounded intervals that the scale will actually use.
    const interval = (c - cents[0]).toFixed(6)
    const ratio = centsToValue(Number(interval))
    const frequency = baseFrequency * ratio
    // Scale.getRatio(0) also needs the reciprocal of the final interval.
    const last = i === cents.length - 2
    if (!Number.isFinite(frequency) || frequency <= 0 || (last && !Number.isFinite(1 / ratio))) {
      throw new Error('Invalid exact tuning')
    }
    return interval
  })
  return { name, baseMidiNote: 0, baseFrequency, sourceText: intervals.join('\n') }
}
