# Config

Capability: gives the settings the host or the server was started with.

`CoreConfigService` reads and validates the environment once at boot; `config.config.ts` lists the keys each side reads.

## Language

**Setting**:
One value the host or the server reads from its environment at boot, validated before anything else starts.
_Avoid_: option, flag, parameter

**Adapter mode**:
Whether the host runs its real adapters or the fake ones used by tests and demos.
_Avoid_: test mode, mock mode
