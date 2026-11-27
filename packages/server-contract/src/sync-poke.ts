import { z } from "zod";

export const POKE_PROTOCOL = 1;

export const POKE_PATH = `/sync/poke/v${POKE_PROTOCOL}`;

export const POKE_PING_INTERVAL_MS = 30_000;

export const POKE_SILENCE_LIMIT_MS = 75_000;

export const POKE_MAX_PAYLOAD_BYTES = 1024;

export const POKE_CLOSE_CODES = { SIGNED_OUT: 4401 } as const;

export const pokeFrameSchema = z.object({ seq: z.number().int().min(0) });

export type PokeFrame = z.infer<typeof pokeFrameSchema>;
