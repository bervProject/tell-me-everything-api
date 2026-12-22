import { feathers } from '@feathersjs/feathers';
import socketio from '@feathersjs/socketio-client';
import auth from '@feathersjs/authentication-client';
import io from 'socket.io-client';

const app = feathers();

const socket = io(process.env.REACT_APP_ENDPOINT || 'http://localhost:3030', {
  transports: ['websocket'],
});

// Cast: socketio-client may bundle a different @feathersjs/feathers copy,
// which makes the (identical at runtime) Application types incompatible.
app.configure(
  socketio(socket) as unknown as Parameters<typeof app.configure>[0],
);
app.configure(
  auth({
    storageKey: 'token',
  }),
);

export default app;
