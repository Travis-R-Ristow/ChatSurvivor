# Chat Survivors

Chat Survivors is a hosted game that uses WebGL for rendering and WebSockets for real-time communication.

## Development

Before making code changes, read [CODE_STANDARDS.md](./CODE_STANDARDS.md). These standards define the repository's expectations for maintainable, secure, performant code and require clarification instead of assumptions.

## Local Setup

1. Install Node.js 22 or newer.
2. Run `npm install`.
3. Run `npm run dev`.
4. Open `http://localhost:3000`.

The WebSocket endpoint is available at `ws://localhost:3000/ws`.

## Current World Skeleton

- The survivor client is the world owner/admin for chunk generation.
- The server issues a survivor auth token on room creation; only that token can join as survivor.
- The survivor sends world chunk upserts/removals to the server over WebSocket.
- The survivor also streams survivor position state so zombie clients follow authoritative survivor movement.
- The server stores and relays the world state to all clients in the room.
- Chunk cleanup uses an 8000ms dead timer from survivor-side world management.
- Survivor movement uses WASD/arrow keys with a 15% center zone before camera scrolling.
- Visibility uses hard line-of-sight ray casting with wall blocking and no fog memory outside current sight.

## Production

Run `npm run build` to compile the TypeScript API. Run `npm start` to serve the compiled API and the Web UI.
