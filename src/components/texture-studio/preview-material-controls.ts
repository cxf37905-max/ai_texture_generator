import { type MeshPhysicalMaterial, ShaderChunk, Vector3 } from 'three';
import { materialColorAdjustments } from '@/lib/textures/material-color-adjustments';

export function connectPreviewMaterialControls(material: MeshPhysicalMaterial) {
  const compileMaterial = material.onBeforeCompile.bind(material);
  const roughnessAdjustment = { value: 0 };
  const tintMultiplier = { value: new Vector3(1, 1, 1) };
  const tintStrength = { value: 0 };
  const brightness = { value: 0 };
  const saturation = { value: 1 };
  const rotation = { value: 0 };
  material.onBeforeCompile = (shader, renderer) => {
    compileMaterial(shader, renderer);
    shader.uniforms.previewRoughnessAdjustment = roughnessAdjustment;
    shader.uniforms.previewTintMultiplier = tintMultiplier;
    shader.uniforms.previewTintStrength = tintStrength;
    shader.uniforms.previewBrightness = brightness;
    shader.uniforms.previewSaturation = saturation;
    shader.uniforms.previewRotation = rotation;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float previewRoughnessAdjustment;
        uniform vec3 previewTintMultiplier;
        uniform float previewTintStrength;
        uniform float previewBrightness;
        uniform float previewSaturation;
        uniform float previewRotation;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        ShaderChunk.roughnessmap_fragment.replace(
          'roughnessFactor *= texelRoughness.g;',
          'roughnessFactor *= previewRoughnessAdjustment < 0.0 ? texelRoughness.g * (1.0 + previewRoughnessAdjustment) : mix(texelRoughness.g, 1.0, previewRoughnessAdjustment);'
        )
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (previewTintStrength > 0.0 || previewBrightness != 0.0 || previewSaturation != 1.0) {
          vec4 srgb = sRGBTransferOETF(diffuseColor);
          float luminance = dot(srgb.rgb, vec3(0.2126, 0.7152, 0.0722));
          srgb.rgb = mix(srgb.rgb, luminance * previewTintMultiplier, previewTintStrength);
          float gray = dot(srgb.rgb, vec3(0.2126, 0.7152, 0.0722));
          srgb.rgb = mix(vec3(gray), srgb.rgb, previewSaturation);
          srgb.rgb = previewBrightness >= 0.0 ? mix(srgb.rgb, vec3(1.0), previewBrightness) : srgb.rgb * (1.0 + previewBrightness);
          srgb.rgb = clamp(srgb.rgb, 0.0, 1.0);
          diffuseColor = sRGBTransferEOTF(srgb);
        }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        ShaderChunk.normal_fragment_maps.replace(
          'mapN.xy *= normalScale;',
          `mapN.xy *= normalScale;
        #ifdef USE_TANGENT
          float c = cos(previewRotation), s = sin(previewRotation);
          mapN.xy = vec2(c * mapN.x + s * mapN.y, -s * mapN.x + c * mapN.y);
        #endif`
        )
      );
  };
  return (
    roughness: number,
    tint: string,
    strength: number,
    lightness = 0,
    colorSaturation = 1,
    rotationDegrees = 0
  ) => {
    roughnessAdjustment.value = roughness;
    const controls = materialColorAdjustments({ tint, tintStrength: strength });
    tintMultiplier.value.set(
      controls.tint[0],
      controls.tint[1],
      controls.tint[2]
    );
    tintStrength.value = controls.strength;
    brightness.value = lightness;
    saturation.value = colorSaturation;
    rotation.value = (rotationDegrees * Math.PI) / 180;
  };
}
