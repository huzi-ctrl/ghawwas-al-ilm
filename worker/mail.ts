// Email sent to the site's addresses (for example privacy@ghawwas-al-ilm.co.uk) arrives here
// through Cloudflare Email Routing (a "Send to a Worker" rule) and is forwarded to every address
// in the MAIL_FORWARD_TO secret, comma-separated. Each must be a verified destination address
// in Email Routing. The addresses live only in that secret, never in the code.

/** The part of Cloudflare's incoming email message this needs. */
export interface IncomingEmail {
  readonly from: string;
  readonly to: string;
  forward(rcptTo: string): Promise<unknown>;
  setReject(reason: string): void;
}

export function forwardAddresses(list: string | undefined): string[] {
  return (list ?? "")
    .split(",")
    .map((a) => a.trim())
    .filter((a) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a));
}

/** Forwards to every address; rejects the message only if none of them took it. */
export async function forwardEmail(message: IncomingEmail, list: string | undefined): Promise<number> {
  const addresses = forwardAddresses(list);
  if (addresses.length === 0) {
    message.setReject("This address is not set up to receive mail yet.");
    return 0;
  }
  const results = await Promise.allSettled(addresses.map((a) => message.forward(a)));
  const delivered = results.filter((r) => r.status === "fulfilled").length;
  for (const [i, r] of results.entries()) {
    if (r.status === "rejected") {
      console.error(JSON.stringify({ kind: "mail-forward-failed", to: message.to, destination: i, error: String(r.reason) }));
    }
  }
  if (delivered === 0) message.setReject("This message could not be delivered. Please try again later.");
  return delivered;
}
