import http from "node:http";
import express, { type Express } from "express";
import { WebSocketServer } from "ws";
import { createRoom, hasRoom, isValidJoinCode } from "./rooms.js";
import {
  attachRoomWebSocketHandlers,
  scheduleSurvivorConnectTimeout,
} from "./websocket.js";

const ROOM_NOT_FOUND = "Room not found";
const INVALID_JOIN_CODE = "Join code must contain six digits";
const ROOM_ALLOCATION_FAILED = "Unable to allocate a room";

export function createApplication(publicDirectory: string): Express {
  const application = express();

  application.disable("x-powered-by");

  application.get("/api/health", (_request, response) => {
    response.status(200).json({ status: "ok" });
  });

  application.post("/api/rooms", (_request, response) => {
    const room = createRoom();

    if (!room) {
      response.status(503).json({ error: ROOM_ALLOCATION_FAILED });
      return;
    }

    scheduleSurvivorConnectTimeout(room.joinCode);
    response.status(201).json({
      joinCode: room.joinCode,
      role: "survivor",
      survivorToken: room.survivorToken,
    });
  });

  application.get("/api/rooms/:joinCode", (request, response) => {
    const joinCode = request.params.joinCode;

    if (!isValidJoinCode(joinCode)) {
      response.status(400).json({ error: INVALID_JOIN_CODE });
      return;
    }

    response.set("Cache-Control", "no-store");

    if (!hasRoom(joinCode)) {
      response.status(404).json({ error: ROOM_NOT_FOUND });
      return;
    }

    response.status(200).json({
      joinCode,
      role: "zombie",
    });
  });

  application.use("/vanilla", express.static(publicDirectory));
  application.use(express.static(publicDirectory));
  return application;
}

export function isAllowedWebSocketOrigin(origin: string | undefined, host: string | undefined): boolean {
  if (!origin) {
    return true;
  }

  const configuredOrigins = process.env.ALLOWED_ORIGINS;

  if (configuredOrigins) {
    const allowed = configuredOrigins.split(",").map((value) => value.trim());
    return allowed.includes(origin);
  }

  if (!host) {
    return false;
  }

  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function createWebSocketServer(server: http.Server): WebSocketServer {
  const webSocketServer = new WebSocketServer({
    server,
    path: "/ws",
    verifyClient: (info: { origin: string; secure: boolean; req: http.IncomingMessage }) =>
      isAllowedWebSocketOrigin(info.origin, info.req.headers.host),
  });
  attachRoomWebSocketHandlers(webSocketServer);
  return webSocketServer;
}
