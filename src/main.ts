import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApplication, createWebSocketServer } from "./server.js";

const moduleDirectory = path.dirname(fileURLToPath(import.meta.url));
const publicDirectory = path.resolve(moduleDirectory, "..", "public");
const application = createApplication(publicDirectory);
const server = http.createServer(application);
const webSocketServer = createWebSocketServer(server);
const port = Number(process.env.PORT ?? 3000);

server.listen(port, () => {
  console.log(`Chat Survivors listening on port ${port}`);
});

function shutdown(): void {
  webSocketServer.close();
  server.close();
}

process.once("SIGTERM", shutdown);
process.once("SIGINT", shutdown);
