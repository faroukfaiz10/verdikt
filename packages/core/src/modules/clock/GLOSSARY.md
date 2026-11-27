# Clock

Capability: tells the modules of the core what time it is.

`ClockService` is where the core reads the instants it stores: an entity never reads the time, whoever creates or changes one passes the instant in, so the dates a sync compares field by field all come from the same clock, which a test sets. Timers and process start times measured outside the domain still read the system time directly.

## Language

**Instant**:
The moment a command happens, which every entity it creates or changes receives and never reads for itself.
_Avoid_: current time, wall-clock time
