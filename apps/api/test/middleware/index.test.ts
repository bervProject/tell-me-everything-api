import configureMiddleware from "../../src/middleware";

describe("middleware configuration", () => {
  it("registers correlation, headers and the signed line-bot route", () => {
    const use = jest.fn();
    const app: any = {
      use,
      get: (k: string) => ({ lineAccessToken: "tok", lineSecret: "sec" })[k],
    };
    configureMiddleware(app);
    expect(use).toHaveBeenCalledTimes(3);
    expect(use.mock.calls[2][0]).toBe("line-bot");
    expect(use.mock.calls[2]).toHaveLength(3);
  });

  it("throws when the LINE channel secret is missing", () => {
    const app: any = { use: jest.fn(), get: () => undefined };
    expect(() => configureMiddleware(app)).toThrow("no channel secret");
  });
});
