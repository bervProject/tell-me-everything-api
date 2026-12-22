// Use this hook to manipulate incoming or outgoing data.
// For more information on hooks see: http://docs.feathersjs.com/api/hooks.html
import { Hook, HookContext } from "@feathersjs/feathers";
import AES from "crypto-js/aes";
import Utf8 from "crypto-js/enc-utf8";
import logger from "../logger";

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export default (options = {}): Hook => {
  return async (context: HookContext) => {
    const { headers } = context.params;
    const messagePassword = headers?.key;
    if (!messagePassword) {
      // without header
      return context;
    }
    const { result } = context;
    const output = AES.decrypt(result.text, messagePassword).toString(Utf8);
    const extra: Record<string, unknown> = { text: output };
    if (!result.openedAt) {
      try {
        const openedAt = new Date();
        // internal call (no provider), so external patch restrictions don't apply
        await context.app
          .service("message")
          .patch(context.id as any, { openedAt } as any);
        extra.openedAt = openedAt;
      } catch (error) {
        logger.error("Failed to mark message as opened", {
          id: context.id,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
    context.result = Object.assign(result, extra);
    return context;
  };
};
