# Logging

Capability: writes structured log lines with secrets redacted.

`LoggingService` writes through the logger port, which `CoreLoggingModule.forPino` binds to `@repo/logging`.

## Language

**Log line**:
One structured record with a level, a message and its fields.
_Avoid_: entry, event

**Log level**:
How serious a log line is, from `trace` to `fatal`, and the lowest one a running side writes.
_Avoid_: severity, verbosity

**Binding**:
A field every log line of a logger carries, such as the service or the run it belongs to.
_Avoid_: context, tag, label
