# Chat Survivors

<p align="center">
  <img src="./public/images/logo.jpg" alt="Chat Survivors logo" width="50%" style="border-radius: 10%;"/>
</p>

### Chat Survivors is a hosted game that uses WebGL for rendering and WebSockets for real-time communication.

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
- Zombie clients predict their own movement locally and only use host snapshots for initial spawn, remote zombies, and game-state changes.
- Survivor relays remote zombie positions at 30Hz, while each zombie receives its own authoritative reconciliation state at 60Hz.
- Survivors can copy the six-digit room code or copy a zombie auto-join link from the in-game join code HUD.
- Main menu renders a slow-moving, greyed map backdrop with centered role cards and a short gameplay overview section; players can drag/flick the backdrop for a small easter egg pan effect.
- A dedicated `/info.html` page explains host-side modding and authority/anti-cheat flow for both quick human reading and detailed creator/agent implementation guidance.
- Modders can tune one config surface in `public/game/mod-config.js` and optionally wire runtime callbacks via `window.ChatSurvivorsModHooks` signals.
- The main menu Settings panel stores a versioned local profile with clamped gameplay/network sliders, synchronized colors, and JSON import/export. Enabling defaults preserves the custom profile.
- Survivor hosts send changed settings and mod values to zombie clients when the room starts and when players join. While paused, the host can resend config and authoritative state with **Resync Clients & Config**.
- Only the survivor can pause or resume a match; host window blur auto-pauses for all players.
- Shield power-up lasts 3 seconds, continuously repels nearby zombies, prevents survivor contact damage, and is visible to all players.
- Pushback power-up now emits a short visible pulse to all players, and power-up inventory slots include icon glyphs in addition to color.
- Slow power-up applies only to zombies inside survivor AoE and now shows a shared AoE visual around the survivor.
- Speed power-up shows a shared visual aura around the survivor while active.
- Shield visual is an octagon matching shield size; pushback visual is an expanding circle matching pushback range.
- Pushback now moves zombies toward the pushback ring boundary (not far beyond it), and power-up spawns rotate through all types before repeating.
- Zombies found outside loaded world chunks are relocated near the survivor (farther-screen spawn) on chunk removals, with a low-frequency fallback sweep for safety, and ground powerups outside loaded chunks are despawned.
- Zombie contact now gives a small survivor bounce with temporary invulnerability; survivor flashes fast-to-slow during that invulnerability window.
- Chunk cleanup uses a 7000ms dead timer from survivor-side world management.
- Survivor movement uses WASD/arrow keys with a 15% center zone before camera scrolling.
- Visibility uses hard line-of-sight ray casting with wall blocking and no fog memory outside current sight.

## Production

Run `npm run build` to compile the TypeScript API. Run `npm start` to serve the compiled API and the Web UI.
