import { describe, it, expect } from 'vitest'

import { importFile } from '@/importers'
import { AnaMarkImporter } from '../anamark'
import V1_SCALE from '../../exporters/__tests__/anamark.v1.tun?raw'
import UNIT_TEST_SCALE from './unittestscale.tun?raw'

describe('Anamark importer', () => {
  it('imports the exact tuning of a v1 export with note 0 as the implicit unison', () => {
    const { name, baseMidiNote, baseFrequency, sourceText } = new AnaMarkImporter().parseText(
      V1_SCALE,
      'scale.tun'
    )
    expect(name).toBe('test')
    expect(baseMidiNote).toBe(0)
    expect(baseFrequency).toBeCloseTo(440 * 2 ** (-119 / 12), 8)
    const lines = sourceText.split('\n')
    expect(lines).toHaveLength(127)
    expect(lines[0]).toBe('215.641287')
    expect(lines[1]).toBe('860.000000')
    expect(lines[126]).toBe('21815.641287')
  })

  it('expands a periodic exact tuning using its base frequency and note numbers', () => {
    const text = [
      '; No [Functional Tuning] in this file',
      '[Exact Tuning]',
      'BaseFreq = 10',
      'note 12 = 1200',
      'note 4 = 412.5 ; E'
    ].join('\r\n')
    const { baseFrequency, sourceText } = new AnaMarkImporter().parseText(text, 'periodic.tun')
    const lines = sourceText.split('\n')
    expect(baseFrequency).toBe(10)
    expect(lines[0]).toBe('100.000000')
    expect(lines[15]).toBe('1612.500000')
    expect(lines[126]).toBe('12700.000000')
  })

  it('repeats a nonzero note 0 at the periodic point in a short table', () => {
    const text = '[Exact Tuning]\nnote 0 = 25\nnote 12 = 1200'
    const { sourceText } = new AnaMarkImporter().parseText(text, 'offset.tun')
    const lines = sourceText.split('\n')
    expect(lines[0]).toBe('75.000000')
    expect(lines[11]).toBe('1200.000000')
    expect(lines[23]).toBe('2400.000000')
  })

  it('balances the base frequency against large offsets before conversion', () => {
    const notes = Array.from({ length: 128 }, (_, i) => `note ${i} = ${1228800 + 50 * i}`)
    const text = ['[Exact Tuning]', 'BaseFreq = 1e-307', ...notes].join('\n')
    const result = new AnaMarkImporter().parseText(text, 'offset.tun')
    expect(result.baseFrequency).toBeCloseTo(17.97693134862316, 10)
    const expected = notes.slice(1).map((_, i) => ((i + 1) * 50).toFixed(6))
    expect(result.sourceText.split('\n')).toEqual(expected)
  })

  it('rejects exact tunings that overflow or underflow during conversion', () => {
    for (const notes of [
      'note 0 = 2000000',
      'note 0 = -2000000',
      'note 1 = 1e308',
      // The period is representable, but repeated notes are not.
      'note 1 = 11000',
      'note 1 = -11000',
      // A finite ratio can overflow or underflow when multiplied by the base frequency.
      'BaseFreq = 2\nnote 1 = 1227600\nnote 127 = 12700',
      'BaseFreq = 0.5\nnote 1 = -1288800\nnote 127 = 12700',
      // Rounding to six decimals reaches 1024 octaves.
      'BaseFreq = 1\nnote 1 = 1228799.9999996\nnote 127 = 12700',
      // The scale inverts the last ratio when computing note 0.
      'note 127 = -1230000'
    ]) {
      const text = `[Exact Tuning]\n${notes}`
      expect(() => new AnaMarkImporter().parseText(text, 'invalid.tun')).toThrow(
        'Invalid exact tuning'
      )
    }
  })

  it.each([2000000, -2000000])('rejects note 1 at %i cents in a full v1 table', (cents) => {
    const text = V1_SCALE.replace('note 1= -4784.358713', `note 1= ${cents}`)
    expect(() => new AnaMarkImporter().parseText(text, 'invalid.tun')).toThrow(
      'Invalid exact tuning'
    )
  })

  it('rejects a file import when parsing fails', async () => {
    const file = new File(['[Exact Tuning]\nnote 0 = 2000000'], 'invalid.tun')
    const event = new Event('change')
    Object.defineProperty(event, 'target', { value: { files: [file] } })
    await expect(importFile('anamark', event)).rejects.toThrow('Invalid exact tuning')
  })

  it('can parse text', () => {
    const importer = new AnaMarkImporter()
    const { sourceText, name, baseMidiNote, baseFrequency } = importer.parseText(
      UNIT_TEST_SCALE,
      'unittestscale.tun'
    )
    const lines = sourceText.split('\n')

    expect(lines[0]).toBe('111.00000')

    expect(name).toBe('Unit Test Scale')
    expect(baseFrequency).toBeCloseTo(444)
    expect(baseMidiNote).toBe(68)
  })
})
