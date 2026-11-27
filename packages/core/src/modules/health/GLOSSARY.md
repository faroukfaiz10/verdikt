# Health

Capability: tells whether the server can serve.

`GetHealthQuery` checks each dependency the server needs and answers with a `HealthReportVO`.

## Language

**Health report**:
Whether the server is up, with the outcome of each check it ran to decide it.
_Avoid_: status page, heartbeat

**Check**:
One test of a dependency the server needs, such as the database, that is either up or down.
_Avoid_: probe, ping
