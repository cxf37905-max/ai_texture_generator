import {
  defaultMaterialSettings,
  type MaterialSettings,
} from './material-presets';

// 铺法和外形起伏交给材质设置，下载图片只包含材质本身的修改。
export function materialImageExportSettings(
  settings: MaterialSettings
): MaterialSettings {
  return {
    ...settings,
    repeats: 1,
    rotation: 0,
    seed: 0,
    relief: defaultMaterialSettings(settings.material).relief,
  };
}
