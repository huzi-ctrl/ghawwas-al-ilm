// The fetch the Gemini checker uses to go through the relay in the EU (relay.ts).

interface RelayStub {
  fetch(request: Request): Promise<Response>;
}
interface RelayNamespace {
  idFromName(name: string): unknown;
  get(id: unknown, options?: { locationHint: string }): RelayStub;
}
/** The binding CHECKER_RELAY (wrangler.jsonc). */
export interface RelayBinding extends RelayNamespace {
  jurisdiction(name: "eu"): RelayNamespace;
}

/** The relay's namespace held to the EU. Local development has no jurisdictions: there, the plain one. */
function inEu(relay: RelayBinding): RelayNamespace {
  try {
    return relay.jurisdiction("eu");
  } catch {
    return relay;
  }
}

/** A fetch through the relay; if the relay itself fails, the call is made from here instead. */
export function relayFetch(relay: RelayBinding, direct: typeof fetch = (input, init) => fetch(input, init)): typeof fetch {
  return async (input, init) => {
    try {
      const eu = inEu(relay);
      return await eu.get(eu.idFromName("gemini"), { locationHint: "weur" }).fetch(new Request(input, init));
    } catch (error) {
      if (init?.signal?.aborted) throw error;
      console.warn("checker relay failed, calling directly:", error instanceof Error ? error.message : String(error));
      return direct(input, init);
    }
  };
}
