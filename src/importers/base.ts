/**
 * Canonical parse result used by all text importers.
 */
export type ImportResult = {
  sourceText: string
  name?: string
  baseMidiNote?: number
  baseFrequency?: number
}

/**
 * Base class for text-based scale importers.
 */
export abstract class TextImporter {
  event?: Event

  constructor(event?: Event) {
    this.event = event
  }

  abstract parseText(input: string, filename: string): ImportResult

  /**
   * Reads the selected file and delegates text parsing to the concrete importer.
   */
  parse() {
    if (this.event == null || this.event.target == null) {
      throw new Error('Missing event target element')
    }
    const target: HTMLInputElement = this.event.target as HTMLInputElement
    if (target.files === null) {
      throw new Error('Missing files')
    }
    const files: FileList = target.files
    if (!files.length) {
      throw new Error('Missing file')
    }
    const file = files[0]
    const reader = new FileReader()

    return new Promise<string>((resolve, reject) => {
      reader.addEventListener('load', () => resolve(reader.result as string))
      reader.addEventListener('error', reject)
      reader.readAsText(file)
    }).then((text) => this.parseText(text, file.name))
  }
}
