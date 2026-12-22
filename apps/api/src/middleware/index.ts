import { createNamespace } from "cls-hooked";
import { Application } from "../declarations";
import correlation from "./correlation";
import headersCatch from "./headers-catch";
// Don't remove this comment. It's needed to format import lines nicely.
const logNamespace = createNamespace("logger");
export default function (app: Application): void {
  app.use(correlation(logNamespace));
  app.use(headersCatch());
  // The LINE signature middleware is attached to the `line-bot` service itself
  // (see services/line-bot/line-bot.service.ts). Registering it here would put
  // it after Feathers' REST dispatcher, which runs the service first.
}
