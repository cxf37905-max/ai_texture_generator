export interface AuthorMaterialSettings {
  displacement?: { scale: number; midlevel: number };
  usesDisplacement?: false;
  scatteringStrength?: number;
  scatteringInput?: 'scale';
  usesRoughnessForDiffuse?: true;
  normalStrength?: number;
  ior?: number;
  transmission?: number;
  roughness?: number;
  metalness?: number;
}

export interface AuthorSettingsFile {
  name: string;
  url: string;
  format: 'blend';
}
