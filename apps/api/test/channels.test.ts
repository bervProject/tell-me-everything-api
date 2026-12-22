import fc from "fast-check";
import channels, { recipientChannelName } from "../src/channels";

type Sent = { channel: string; data: any };

function buildApp() {
  const publishers: Record<string, (data: any) => any> = {};
  const channelCalls: string[] = [];
  const app: any = {
    channel: (name: string) => {
      channelCalls.push(name);
      return { send: (data: any): Sent => ({ channel: name, data }) };
    },
    on: () => undefined,
    service: () => ({
      publish: (event: string, fn: (data: any) => any) => {
        publishers[event] = fn;
      },
    }),
  };
  channels(app);
  return { publishers, channelCalls };
}

const email = fc
  .tuple(
    fc.stringMatching(/^[A-Za-z0-9._-]{1,20}$/),
    fc.stringMatching(/^[A-Za-z0-9-]{1,10}$/),
  )
  .map(([l, d]) => `${l}@${d}.com`);

describe("channels publisher", () => {
  // Feature: testing-docs-notification-ecs, Property 8: Events reach only the recipient channel
  // **Validates: Requirements 4.8, 4.9**
  it("publishes created and patched only to emails/<to> and hides text", () => {
    const { publishers } = buildApp();
    fc.assert(
      fc.property(
        email,
        fc.string(),
        fc.constantFrom("created", "patched"),
        (to, text, event) => {
          const result = publishers[event]({ id: 1, to, text });
          expect(result).toEqual({
            channel: `emails/${to.toLowerCase()}`,
            data: { id: 1, to },
          });
          expect(result.data).not.toHaveProperty("text");
        },
      ),
      { numRuns: 100 },
    );
  });

  // Feature: testing-docs-notification-ecs, Property 8: Events reach only the recipient channel
  // **Validates: Requirements 4.8, 4.9**
  it("returns no channel when the message has no recipient", () => {
    const { publishers, channelCalls } = buildApp();
    fc.assert(
      fc.property(
        fc.constantFrom(undefined, null, ""),
        fc.constantFrom("created", "patched"),
        (to, event) => {
          expect(recipientChannelName(to)).toBeNull();
          expect(publishers[event]({ id: 1, to, text: "x" })).toEqual([]);
        },
      ),
      { numRuns: 100 },
    );
    expect(channelCalls).toEqual([]);
  });
});
