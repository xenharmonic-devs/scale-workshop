import { describe, it, expect } from 'vitest'

import KontaktExporter from '../kontakt'

import EXPECTED_CONTENT from './kontakt.txt?raw'
import { getTestData } from './test-data'

describe('Max/MSP exporter', () => {
  it('can handle all line types', () => {
    const params = getTestData('Kontakt tuning script exporter unit test v0.0.0')
    const exporter = new KontaktExporter(params)
    expect(exporter.getFileContents()).toBe(EXPECTED_CONTENT)
  })

  it('can disable sample remapping', () => {
    const params = getTestData('Kontakt tuning script exporter unit test v0.0.0')
    params.remapKontaktSamples = false
    const exporter = new KontaktExporter(params)
    const fileContents = exporter.getFileContents()

    for (let i = 0; i < 128; i++) {
      expect(fileContents).toContain(`%keynum[${i}] := ${i}`)
    }
    expect(fileContents).toContain('%tune[30] := -2340000')
    expect(fileContents).toContain('%tune[100] := 2660000')
  })

  it('can tune remapped samples downwards only', () => {
    const params = getTestData('Kontakt tuning script exporter unit test v0.0.0')
    params.kontaktDetuneOnly = true
    const exporter = new KontaktExporter(params)
    const fileContents = exporter.getFileContents()

    const tunings = [...fileContents.matchAll(/%tune\[\d+\] := (-?\d+)/g)].map((m) => Number(m[1]))
    expect(tunings).toHaveLength(128)
    for (const tuning of tunings) {
      // The highest sample has nothing above it to detune from
      expect(tuning).toBeGreaterThan(-100000)
      expect(tuning).toBeLessThanOrEqual(50000)
    }

    const regular = new KontaktExporter(
      getTestData('Kontakt tuning script exporter unit test v0.0.0')
    ).getFileContents()
    const pairs = (contents: string) =>
      [...contents.matchAll(/%keynum\[(\d+)\] := (\d+)\r?\n%tune\[\d+\] := (-?\d+)/g)].map((m) => [
        Number(m[2]),
        Number(m[3])
      ])
    const expected = pairs(regular).map(([keynum, tuning]) =>
      tuning > 0 && keynum < 127 ? [keynum + 1, tuning - 100000] : [keynum, tuning]
    )
    expect(expected).not.toEqual(pairs(regular))
    expect(pairs(fileContents)).toEqual(expected)
  })
})
