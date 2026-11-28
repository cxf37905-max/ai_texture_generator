import type { AuthorMaterialSettings } from './author-material-settings';

let shadingDefaults: Promise<string> | undefined;

// 从原站实际嵌入的查看器读取默认值，不把下载包的模板值当作官网效果。
export async function ambientWebsiteSettings(
  previews: { url: string }[] = []
): Promise<AuthorMaterialSettings | undefined> {
  const preview = previews.find((entry) =>
    entry.url.startsWith('https://releases.pbr.one/main/material-shading.html#')
  );
  if (!preview) return undefined;
  const url = new URL(preview.url);
  const parameters = new URLSearchParams(url.hash.slice(1));
  shadingDefaults ??= fetch(
    'https://releases.pbr.one/main/js/views/material-shading.js',
    { signal: AbortSignal.timeout(45000) }
  )
    .then(async (response) => {
      if (!response.ok)
        throw new Error(
          `Unable to read the author's website viewer (${response.status}).`
        );
      return response.text();
    })
    .catch((error) => {
      shadingDefaults = undefined;
      throw error;
    });
  const script = await shadingDefaults;
  const value = (key: string) => {
    const raw =
      parameters.get(key) ??
      new RegExp(`"${key}"\\s*:\\s*([0-9.eE+-]+)`).exec(script)?.[1];
    if (raw === undefined || raw.trim() === '' || !Number.isFinite(Number(raw)))
      throw new Error(`The website viewer does not expose a readable ${key}.`);
    return Number(raw);
  };
  if (
    !/displacementBias\s*=\s*newSceneConfiguration\["displacement_scale"\]\s*\/\s*-2/.test(
      script
    )
  )
    throw new Error(
      'The author website has changed its displacement calculation.'
    );
  return {
    displacement: { scale: value('displacement_scale'), midlevel: 0.5 },
    normalStrength: value('normal_scale'),
  };
}
