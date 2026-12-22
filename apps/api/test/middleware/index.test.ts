import configureMiddleware from "../../src/middleware";

describe("middleware configuration", () => {
  it("registers correlation and headers middleware", () => {
    const use = jest.fn();
    const app: any = { use, get: jest.fn() };
    configureMiddleware(app);
    expect(use).toHaveBeenCalledTimes(2);
  });
});
