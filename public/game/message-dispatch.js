export function dispatchMessageByType(message, handlers) {
  const handler = handlers[message.type];

  if (!handler) {
    return;
  }

  handler(message);
}
