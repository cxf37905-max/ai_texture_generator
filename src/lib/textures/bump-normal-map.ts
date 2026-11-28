// Bump（灰度高度图）转 OpenGL 法线：Sobel 梯度，输出与法线贴图一致的 RGBA 格式。
// 高度采样按平铺包裹处理，与材质贴图的 RepeatWrapping 保持一致。
export function bumpToNormalPixels(
  bump: Uint8ClampedArray,
  width: number,
  height: number,
  strength = 4
) {
  const heightAt = (x: number, y: number) =>
    bump[(((y + height) % height) * width + ((x + width) % width)) * 4];
  const normal = new Uint8ClampedArray(bump.length);
  const scale = strength / 255;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      const dx =
        heightAt(x + 1, y - 1) +
        2 * heightAt(x + 1, y) +
        heightAt(x + 1, y + 1) -
        heightAt(x - 1, y - 1) -
        2 * heightAt(x - 1, y) -
        heightAt(x - 1, y + 1);
      const dy =
        heightAt(x - 1, y + 1) +
        2 * heightAt(x, y + 1) +
        heightAt(x + 1, y + 1) -
        heightAt(x - 1, y - 1) -
        2 * heightAt(x, y - 1) -
        heightAt(x + 1, y - 1);
      const nx = -dx * scale;
      const ny = dy * scale;
      const length = Math.hypot(nx, ny, 1);
      normal[offset] = Math.round(((nx / length) * 0.5 + 0.5) * 255);
      normal[offset + 1] = Math.round(((ny / length) * 0.5 + 0.5) * 255);
      normal[offset + 2] = Math.round((1 / length * 0.5 + 0.5) * 255);
      normal[offset + 3] = 255;
    }
  }
  return normal;
}
