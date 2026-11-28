import { type MeshPhysicalMaterial, type WebGLRenderer } from 'three';

// 接缝防裂：位移按顶点权重衰减。接缝两侧顶点权重为 0，两侧位移同时归零，
// 表面在接缝处贴合原始几何，不再被位移拉裂。权重来自细分的 displacementWeight。
export function connectDisplacementSeamWeights(material: MeshPhysicalMaterial) {
  const previous = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float displacementWeight;'
      )
      .replace(
        '#include <displacementmap_vertex>',
        [
          '#ifdef USE_DISPLACEMENTMAP',
          '\ttransformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias ) * displacementWeight;',
          '#endif',
        ].join('\n')
      );
    previous(shader, renderer);
  };
}
