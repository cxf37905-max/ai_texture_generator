// Only public, credential-free image paths from providers supporting CORS.
export function publicTextureImage(url?: string) {
  return url?.startsWith('https://dl.polyhaven.org/file/ph-assets/Textures/') ||
    url?.startsWith('https://raw.githubusercontent.com/Null-MC/Textureless/')
    ? url
    : undefined;
}
