import { describe, expect, it } from "vitest";
import { forwardAddresses, forwardEmail, type IncomingEmail } from "./mail";

function message(fail: string[] = []) {
  const sent: string[] = [];
  let rejected: string | null = null;
  const msg: IncomingEmail = {
    from: "someone@example.com",
    to: "privacy@example.org",
    forward: async (to) => {
      if (fail.includes(to)) throw new Error("destination not verified");
      sent.push(to);
    },
    setReject: (reason) => {
      rejected = reason;
    },
  };
  return { msg, sent, rejected: () => rejected };
}

describe("email forwarding", () => {
  it("reads a comma-separated list and drops anything that is not an address", () => {
    expect(forwardAddresses(" a@x.com, b@y.co.uk ,, nonsense ")).toEqual(["a@x.com", "b@y.co.uk"]);
    expect(forwardAddresses(undefined)).toEqual([]);
  });

  it("forwards to every address", async () => {
    const m = message();
    expect(await forwardEmail(m.msg, "a@x.com,b@y.com")).toBe(2);
    expect(m.sent).toEqual(["a@x.com", "b@y.com"]);
    expect(m.rejected()).toBeNull();
  });

  it("still delivers to the others when one address fails", async () => {
    const m = message(["a@x.com"]);
    expect(await forwardEmail(m.msg, "a@x.com,b@y.com")).toBe(1);
    expect(m.sent).toEqual(["b@y.com"]);
    expect(m.rejected()).toBeNull();
  });

  it("rejects the message when nobody can receive it", async () => {
    const none = message();
    expect(await forwardEmail(none.msg, "")).toBe(0);
    expect(none.rejected()).toMatch(/not set up/);

    const allFail = message(["a@x.com"]);
    expect(await forwardEmail(allFail.msg, "a@x.com")).toBe(0);
    expect(allFail.rejected()).toMatch(/could not be delivered/);
  });
});
