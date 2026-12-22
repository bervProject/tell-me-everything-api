import logger from "../../src/logger";
import lineBotMiddleware from "../../src/middleware/line-bot-middleware";

describe("line-bot-middleware", () => {
  afterEach(() => jest.restoreAllMocks());

  it("logs events and destination, then calls next", () => {
    const info = jest
      .spyOn(logger, "info")
      .mockImplementation((() => logger) as any);
    const next = jest.fn();
    const body = { destination: "U1", events: [{ type: "follow" }] };
    lineBotMiddleware()({ body } as any, {} as any, next);
    expect(info).toHaveBeenCalledWith(JSON.stringify(body.events));
    expect(info).toHaveBeenCalledWith("U1");
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("calls next without logging when there is no body", () => {
    const info = jest
      .spyOn(logger, "info")
      .mockImplementation((() => logger) as any);
    const next = jest.fn();
    lineBotMiddleware()({} as any, {} as any, next);
    expect(info).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
  });
});
