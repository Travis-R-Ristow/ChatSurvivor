function getTileKey(tileX, tileY) {
  return `${tileX},${tileY}`;
}

function markRayVisibility(visibleTiles, getTileAt, startTileX, startTileY, endTileX, endTileY) {
  let currentX = startTileX;
  let currentY = startTileY;
  const deltaX = Math.abs(endTileX - startTileX);
  const deltaY = Math.abs(endTileY - startTileY);
  const stepX = startTileX < endTileX ? 1 : -1;
  const stepY = startTileY < endTileY ? 1 : -1;
  let error = deltaX - deltaY;

  while (true) {
    visibleTiles.add(getTileKey(currentX, currentY));
    const tileValue = getTileAt(currentX, currentY);

    if (tileValue === 1) {
      break;
    }

    if (currentX === endTileX && currentY === endTileY) {
      break;
    }

    const doubledError = error * 2;

    if (doubledError > -deltaY) {
      error -= deltaY;
      currentX += stepX;
    }

    if (doubledError < deltaX) {
      error += deltaX;
      currentY += stepY;
    }
  }
}

export function buildVisibleTileSet(playerWorldX, playerWorldY, tileSize, rayRadiusTiles, getTileAt) {
  const visibleTiles = new Set();
  const playerTileX = Math.floor(playerWorldX / tileSize);
  const playerTileY = Math.floor(playerWorldY / tileSize);
  let offset = -rayRadiusTiles;

  while (offset <= rayRadiusTiles) {
    markRayVisibility(visibleTiles, getTileAt, playerTileX, playerTileY, playerTileX + offset, playerTileY - rayRadiusTiles);
    markRayVisibility(visibleTiles, getTileAt, playerTileX, playerTileY, playerTileX + rayRadiusTiles, playerTileY + offset);
    markRayVisibility(visibleTiles, getTileAt, playerTileX, playerTileY, playerTileX + offset, playerTileY + rayRadiusTiles);
    markRayVisibility(visibleTiles, getTileAt, playerTileX, playerTileY, playerTileX - rayRadiusTiles, playerTileY + offset);
    offset += 1;
  }

  return visibleTiles;
}

export function getTileKeyForRender(tileX, tileY) {
  return getTileKey(tileX, tileY);
}
