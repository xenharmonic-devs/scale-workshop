import { describe, it, expect } from 'vitest'

import AbletonAsclExporter from '../ableton'
import { Interval, evaluateExpression } from 'sonic-weave'
import { getTestData } from './test-data'
import { NEWLINE_TEST, UNIX_NEWLINE, WINDOWS_NEWLINE } from '../../constants'

const NEWLINE = process.platform === 'win32' ? WINDOWS_NEWLINE : UNIX_NEWLINE

describe('Scala exporters', () => {
  it('can handle all line types', () => {
    const params = getTestData('Ableton exporter unit test v0.0.0')
    const sclExporter = new AbletonAsclExporter(params)
    const expectedAsclContents =
      `
      ! test.ascl
      ! Created using Ableton exporter unit test v0.0.0
      !
      Test Scale
      !
      ! default tuning: degree 0 = 440.00000000 Hz
      !
      7
      !
      100.00000000 ! 100.
      6/5 ! C5_5
      960.00000000 ! 4\\5
      5/3 ! 5/3
      531.23404907 ! 1,3591409142295225r
      107.53144798 ! 3486784401/3276800000
      2/1 ! 2/1
      !
      ! @ABL NOTE_NAMES "2/1" "100." "C5_5" "4\\5" "5/3" "1,3591409142295225r" "3486784401/3276800000"
      ! @ABL REFERENCE_PITCH 4 0 440.00000000
      ! @ABL SOURCE Scale Workshop / Xenharmonic developers
      ! @ABL LINK https://scaleworkshop.plainsound.org/
    `
        .split(NEWLINE_TEST)
        .map((l) => l.trim())
        .filter(Boolean)
        .join(NEWLINE) + NEWLINE
    expect(sclExporter.getFileContents()).toBe(expectedAsclContents)
  })

  it('escapes every quote in note names', () => {
    const params = getTestData('Ableton exporter unit test v0.0.0')
    params.labels = ['A"B"C', '2/1']
    params.relativeIntervals = params.relativeIntervals.slice(-2)

    const sclExporter = new AbletonAsclExporter(params)
    const output = sclExporter.getFileContents()

    expect(output).toContain('! @ABL NOTE_NAMES "2/1" "A“B“C"')
  })

  it('keeps an octave written in cents as cents', () => {
    const params = getTestData('cents test')
    params.relativeIntervals = ['1200.0', '2/1'].map(
      (source) => evaluateExpression(source) as Interval
    )
    params.labels = ['1200.0', '2/1']
    const lines = new AbletonAsclExporter(params).getFileContents().split(params.newline)
    expect(lines).toContain('1200.00000000 ! 1200.0')
    expect(lines).toContain('2/1 ! 2/1')
  })
})
