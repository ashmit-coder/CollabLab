# CollabLab

A real-time collaborative whiteboard. Start a board, share the link, and draw together: shapes, freehand ink,
text and live cursors sync instantly between everyone on the board.

## Features

- **Live sync**: every create, move, resize, rotate, restyle and delete is broadcast to the board over Socket.IO.
- **Presence**: named, colored cursors and avatars for everyone on the board.
- **Tools**: select, pen, eraser, rectangle, ellipse, triangle, line and text, with colors, stroke widths and fills.
- **Shareable boards**: each board lives at `/board/<id>`; late joiners receive the current drawing.
- **Export**: download the board as a PNG cropped to its content.
- **Optional sign-in**: Keycloak can be enabled with env vars; otherwise people join as named guests.

Keyboard shortcuts: `1`–`8` pick tools, `Del`/`Backspace` deletes the selection, `Esc` returns to select.

## Project layout

```
client/   React + Vite + fabric.js front end
server/   Express + Socket.IO server (boards are kept in memory)
```

## Running locally

Requires Node 18+ and [pnpm](https://pnpm.io) 8 (`npx pnpm@8 ...` works too).

```bash
# terminal 1: server on http://localhost:5000
cd server
pnpm install
pnpm dev

# terminal 2: client on http://localhost:5173
cd client
pnpm install
pnpm dev
```

Open http://localhost:5173, click **Start a new board**, and open the same board link in a second window to see it sync.

## Configuration

**Client** (`client/.env.local`, see `client/.env.example`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_SERVER_URL` | `http://localhost:5000` | Where the Socket.IO server lives |
| `VITE_KEYCLOAK_URL`, `VITE_KEYCLOAK_REALM`, `VITE_KEYCLOAK_CLIENT_ID` | unset | Set all three to enable Keycloak sign-in |

**Server** (`server/.env`, see `server/.env.example`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `5000` | HTTP/WebSocket port |
| `CLIENT_ORIGIN` | any origin | Comma-separated list of allowed browser origins |

## Notes

Boards are stored in server memory and discarded six hours after the last person leaves. A server restart
clears them, though a client that reconnects with a drawing still open re-uploads it.

## License

MIT
