# Replayable telemetry example

A dependency-free Node.js example that sends a synthetic serial sensor fixture and a streamed input through the same byte framer and parser.

Companion to [Building a Replayable Telemetry Pipeline for Embedded Systems](https://badassdave.com/posts/replayable-telemetry-pipeline/), a forthcoming Engineering Field Notes post on badassdave.

## Run the example

Use Node.js 24 to run the example and its tests.

```sh
git clone https://github.com/d4k7/telemetry-replay-example.git
cd telemetry-replay-example
node replay.mjs
node replay.mjs - < fixtures/bench-probe.txt
node --test ingest.test.mjs
```

Both replay commands print the same six JSON events, one per line. Pass a different fixture path as the first argument to replay another file. Use `-` for standard input.

- [`ingest.mjs`](ingest.mjs) frames a byte stream and validates packets.
- [`replay.mjs`](replay.mjs) adapts file input or standard input to the parser.
- [`fixtures/bench-probe.txt`](fixtures/bench-probe.txt) contains synthetic readings, a malformed line, and a final line with no newline.
- [`ingest.test.mjs`](ingest.test.mjs) checks split input, oversized frame recovery, invalid envelopes, and byte-at-a-time streaming.

## Fixture format

Each fictional packet follows `ENV1,<sequence>,<temperature>` and ends in LF or CRLF. The sequence is a nonnegative JavaScript safe integer. An empty temperature is unavailable. A decimal reading outside −40 to 85 °C or a field that fails decimal validation is invalid. In either case, a valid envelope still yields an observation carrying its sequence number.

The parser emits rejection events for malformed envelopes, frames larger than 128 bytes before LF, and incomplete frames at end of input. The example uses an invented protocol and synthetic data. Standard input exercises stream ingestion without requiring a serial device.
