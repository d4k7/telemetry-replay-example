const maxLineBytes = 128;
const decimal = /^-?\d+(?:\.\d+)?$/;

function temperature(field) {
  if (field === '') return { status: 'unavailable' };
  const value = Number(field);
  if (!decimal.test(field) || !Number.isFinite(value) || value < -40 || value > 85) {
    return { status: 'invalid' };
  }
  return { status: 'valid', celsius: value };
}

function parseLine(line) {
  const fields = line.split(',');
  const sequence = Number(fields[1]);
  if (fields.length !== 3 || fields[0] !== 'ENV1' ||
      !/^\d+$/.test(fields[1]) || !Number.isSafeInteger(sequence)) {
    return { type: 'rejected', reason: 'malformed' };
  }
  return { type: 'observation', sequence, temperature: temperature(fields[2]) };
}

// Both adapters supply an iterable of byte chunks. A newline commits a frame.
export async function* ingest(chunks) {
  let bytes = [];
  let oversized = false;
  for await (const chunk of chunks) {
    for (const byte of chunk) {
      if (byte === 10) {
        if (oversized) {
          yield { type: 'rejected', reason: 'oversized' };
        } else {
          yield bytes.some((value) => value > 127)
            ? { type: 'rejected', reason: 'malformed' }
            : parseLine(Buffer.from(bytes).toString('ascii').replace(/\r$/, ''));
        }
        bytes = [];
        oversized = false;
      } else if (!oversized) {
        if (bytes.length === maxLineBytes) {
          bytes = [];
          oversized = true;
        } else {
          bytes.push(byte);
        }
      }
    }
  }
  if (oversized || bytes.length) {
    yield { type: 'rejected', reason: oversized ? 'oversized' : 'incomplete' };
  }
}
