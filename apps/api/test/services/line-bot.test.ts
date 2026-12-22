import app from "../../src/app";
import configureLineBot from "../../src/services/line-bot/line-bot.service";

describe("'line-bot' service", () => {
  it("registered the service", () => {
    const service = app.service("line-bot");
    expect(service).toBeTruthy();
  });

  it("puts the LINE signature middleware before the service", () => {
    const use = jest.fn();
    const fake: any = {
      use,
      get: (k: string) => ({ lineAccessToken: "tok", lineSecret: "sec" })[k],
      service: () => ({ hooks: jest.fn() }),
    };
    configureLineBot(fake);
    const [path, signature, logging, service] = use.mock.calls[0];
    expect(path).toBe("line-bot");
    expect(typeof signature).toBe("function");
    expect(typeof logging).toBe("function");
    expect(typeof service.create).toBe("function");
  });

  it("throws when the LINE channel secret is missing", () => {
    const fake: any = {
      use: jest.fn(),
      get: () => undefined,
      service: () => ({ hooks: jest.fn() }),
    };
    expect(() => configureLineBot(fake)).toThrow("no channel secret");
  });
});
