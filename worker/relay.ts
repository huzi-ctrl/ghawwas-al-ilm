// Sends the answer checker's calls to Google from inside the EU, wherever the player is.
//
// A Worker runs near the player and calls Google from there. Some networks (seen from the UAE, 25
// and 31 December 2026) reach Cloudflare in Hong Kong, where Google does not offer Gemini: every
// check then failed with "User location is not supported for the API use". A Durable Object
// in the EU jurisdiction always runs in the EU, and so do its calls. It stores nothing.

import { DurableObject } from "cloudflare:workers";

export class CheckerRelay extends DurableObject<unknown> {
  async fetch(request: Request): Promise<Response> {
    return fetch(request);
  }
}
