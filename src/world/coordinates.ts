export const CHUNK_SIZE = 16;
export const WORLD_HEIGHT = 128;
export function splitCoordinate(world: number): { chunk: number; local: number } {
  const block = Math.floor(world);
  const chunk = Math.floor(block / CHUNK_SIZE);
  return { chunk, local: block - chunk * CHUNK_SIZE };
}
export function blockIndex(x: number, y: number, z: number): number {
  if (![x, y, z].every(Number.isInteger) || x < 0 || x >= CHUNK_SIZE ||
      z < 0 || z >= CHUNK_SIZE || y < 0 || y >= WORLD_HEIGHT) {
    throw new RangeError('Block index outside chunk');
  }
  return x + CHUNK_SIZE * (z + CHUNK_SIZE * y);
}
