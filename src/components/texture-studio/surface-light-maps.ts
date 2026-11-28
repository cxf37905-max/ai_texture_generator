import { type MeshPhysicalMaterial, ShaderChunk, type Texture } from 'three';

export function connectSurfaceLightMaps(material: MeshPhysicalMaterial) {
  const translucencyMap = { value: null as Texture | null };
  const scatteringMap = { value: null as Texture | null };
  const scatteringStrength = { value: 1 };
  const programKey = () =>
    `surface-light:${Boolean(translucencyMap.value)}:${Boolean(scatteringMap.value)}`;

  material.customProgramCacheKey = programKey;
  material.onBeforeCompile = (shader) => {
    const translucent = Boolean(translucencyMap.value);
    const scattering = Boolean(scatteringMap.value);
    if (!translucent && !scattering) return;

    shader.uniforms.surfaceTranslucencyMap = translucencyMap;
    shader.uniforms.surfaceScatteringMap = scatteringMap;
    shader.uniforms.surfaceScatteringStrength = scatteringStrength;
    // 作者的雪地透光图接的是表面下散射。这里用网页实时光照近似该效果。
    const surfaceLight = `
      float scatter = 0.0;
      ${
        scattering
          ? `
        scatter = texture2D( surfaceScatteringMap, vMapUv ).r * surfaceScatteringStrength;
      `
          : ''
      }
      ${
        translucent
          ? `
        scatter = max( scatter, texture2D( surfaceTranslucencyMap, vMapUv ).r );
      `
          : ''
      }
      vec3 diffuseIrradiance = mix( irradiance, directLight.color * 0.5, scatter );
      reflectedLight.directDiffuse += diffuseIrradiance
        * diffuseBRDF * ( 1.0 - F );
    `;
    const physicalLights = ShaderChunk.lights_physical_pars_fragment;
    const directDiffuse =
      'reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );';
    if (!physicalLights.includes(directDiffuse))
      throw new Error('3D 材质缺少用于连接透光贴图的光照入口。');
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_physical_pars_fragment>',
      `uniform sampler2D surfaceTranslucencyMap;
       uniform sampler2D surfaceScatteringMap;
       uniform float surfaceScatteringStrength;
       ${physicalLights.replace(directDiffuse, surfaceLight)}`
    );
  };

  return (
    translucency: Texture | null,
    scattering: Texture | null,
    strength = 1
  ) => {
    const previousKey = programKey();
    translucencyMap.value = translucency;
    scatteringMap.value = scattering;
    scatteringStrength.value = strength;
    if (previousKey !== programKey()) material.needsUpdate = true;
  };
}
