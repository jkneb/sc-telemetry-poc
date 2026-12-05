/**
 * Splits a stream of concatenated JSON objects into individual objects.
 *
 * grpcurl prints each streamed message as a pretty-printed JSON object, one after
 * the other, with no separator we can rely on. This tracks brace depth (ignoring
 * braces inside strings) to find where each top-level object ends.
 */
export class JsonObjectSplitter {
  private buffer = "";
  private depth = 0;
  private inString = false;
  private escaped = false;
  private start = -1;

  constructor(private readonly onObject: (value: unknown) => void) {}

  write(chunk: string): void {
    const offset = this.buffer.length;
    this.buffer += chunk;

    for (let i = offset; i < this.buffer.length; i++) {
      const c = this.buffer[i];

      if (this.inString) {
        if (this.escaped) this.escaped = false;
        else if (c === "\\") this.escaped = true;
        else if (c === '"') this.inString = false;
        continue;
      }

      if (c === '"') {
        this.inString = true;
      } else if (c === "{") {
        if (this.depth === 0) this.start = i;
        this.depth++;
      } else if (c === "}" && this.depth > 0) {
        this.depth--;
        if (this.depth === 0) {
          const text = this.buffer.slice(this.start, i + 1);
          try {
            this.onObject(JSON.parse(text));
          } catch {
            // Skip malformed objects instead of killing the whole stream
          }
          // Drop consumed text and restart scanning from the beginning
          this.buffer = this.buffer.slice(i + 1);
          i = -1;
          this.start = -1;
        }
      }
    }

    // Nothing pending outside an object: discard whitespace/noise
    if (this.depth === 0) this.buffer = "";
  }
}
