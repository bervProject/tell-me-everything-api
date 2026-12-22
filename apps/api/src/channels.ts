import { Application } from "./declarations";

/**
 * Name of the channel that receives message events for a recipient.
 * Returns null when there is no recipient.
 */
export function recipientChannelName(
  to: string | null | undefined,
): string | null {
  return to ? `emails/${to.toLowerCase()}` : null;
}

export default function (app: Application): void {
  if (typeof app.channel !== "function") {
    // If no real-time functionality has been configured just return
    return;
  }

  app.on("connection", (connection: any) => {
    // On a new real-time connection, add it to the anonymous channel
    app.channel("anonymous").join(connection);
  });

  app.on("login", (authResult: any, { connection }: any) => {
    // connection can be undefined if there is no
    // real-time connection, e.g. when logging in via REST
    if (connection) {
      const user = connection.user;

      // The connection is no longer anonymous, remove it
      app.channel("anonymous").leave(connection);

      // Add it to the authenticated user channel
      app.channel("authenticated").join(connection);

      // Join the channel for the user's own email so they receive events
      // for messages addressed to them
      const name = recipientChannelName(user?.email);
      if (name) {
        app.channel(name).join(connection);
      }
    }
  });

  // Publish message events only to the recipient, without the encrypted text
  const publishToRecipient = (data: any) => {
    const name = recipientChannelName(data?.to);
    if (!name) {
      return [];
    }
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { text, ...eventData } = data;
    return app.channel(name).send(eventData);
  };

  const messageService: any = app.service("message");
  messageService.publish("created", publishToRecipient);
  messageService.publish("patched", publishToRecipient);
}
