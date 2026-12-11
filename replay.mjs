import { createReadStream } from 'node:fs';
import { ingest } from './ingest.mjs';

const fixture = new URL('./fixtures/bench-probe.txt', import.meta.url);
const input = process.argv[2];
const source = input === '-' ? process.stdin : createReadStream(input ?? fixture);
for await (const event of ingest(source)) {
  console.log(JSON.stringify(event));
}
