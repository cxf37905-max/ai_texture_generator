import { Check, RotateCcw, Shuffle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  defaultMaterialSettings,
  maxMaterialRelief,
  maxSurfaceDetailStrength,
  stoneWallDefaults,
  type MaterialSettings,
} from '@/lib/textures/material-presets';
import { studioMaterialDefaults } from '@/lib/textures/studio-material-profile';
import {
  materialRoughnessAdjustment,
  roughnessSetting,
  roughnessFromSlider,
  roughnessSliderPosition,
} from '@/lib/textures/material-roughness-adjustments';
import { AdjustmentSlider } from './adjustment-slider';
import {
  strengthSliderPosition,
  strengthFromSlider,
} from './adjustment-slider-values';

const swatches = ['#d9cdbb', '#bca48a', '#97a58f', '#92a4ae', '#c4937b'];
const patterns = [1 / 6, 1 / 5, 1 / 4, 1 / 3, 0.5, 1, 2, 3, 4, 5, 6];

export function TextureAppearanceControls({
  settings,
  onChange,
  onShufflePosition,
}: {
  settings: MaterialSettings;
  onChange: (settings: MaterialSettings) => void;
  onShufflePosition: () => void;
}) {
  const baseline = studioMaterialDefaults(settings.material);
  const original = defaultMaterialSettings(settings.material);
  const stone = settings.stoneWall ?? stoneWallDefaults;
  const set = (values: Partial<MaterialSettings>) =>
    onChange({ ...settings, ...values });
  return (
    <div className="appearance-groups">
      <fieldset className="appearance-section">
        <legend>Color</legend>
        <fieldset className="color-control">
          <legend className="sr-only">Color Palette</legend>
          <div className="control-label">
            <label className="custom-color" title="Choose a custom color">
              <input
                type="color"
                aria-label="Custom Color"
                value={settings.tint}
                onChange={(event) =>
                  set({ tint: event.target.value, tintStrength: 1 })
                }
              />
              <span
                className={
                  settings.tintStrength === 0 ? 'color-spectrum' : undefined
                }
                style={
                  settings.tintStrength === 0
                    ? undefined
                    : { background: settings.tint }
                }
              />
            </label>
          </div>
          <div className="color-swatches">
            {swatches.map((color) => (
              <button
                type="button"
                key={color}
                style={{ background: color }}
                aria-label={`Use color ${color}`}
                aria-pressed={
                  settings.tint === color && settings.tintStrength !== 0
                }
                onClick={() => set({ tint: color, tintStrength: 1 })}
              >
                {settings.tint === color && settings.tintStrength !== 0 && (
                  <Check size={12} />
                )}
              </button>
            ))}
            <button
              type="button"
              className="original-color"
              title="Original Color"
              aria-label="Restore Original Color"
              onClick={() =>
                set({ tintStrength: 0, brightness: 0, saturation: 1 })
              }
            >
              <RotateCcw size={12} />
            </button>
          </div>
        </fieldset>
        <AdjustmentSlider
          label="Color Strength"
          hint="Opposite color ← original → chosen color"
          value={settings.tintStrength}
          min={-1}
          onChange={(tintStrength) => set({ tintStrength })}
        />
        <AdjustmentSlider
          label="Brightness"
          hint="Darker ← original → lighter"
          value={settings.brightness ?? 0}
          min={-1}
          onChange={(brightness) => set({ brightness })}
        />
        <AdjustmentSlider
          label="Saturation"
          hint="Grayscale ← original → vivid"
          value={(settings.saturation ?? 1) - 1}
          min={-1}
          onChange={(position) => set({ saturation: position + 1 })}
        />
      </fieldset>
      <fieldset className="appearance-section">
        <legend>Surface</legend>
        <AdjustmentSlider
          label="Roughness"
          hint="Polished ← original → matte"
          value={roughnessSliderPosition(
            materialRoughnessAdjustment(settings, original.roughness)
          )}
          min={-1}
          unit=""
          onChange={(position) => {
            const amount = roughnessFromSlider(position);
            set({
              roughness: roughnessSetting(amount, original.roughness),
              roughnessAdjustment: amount,
            });
          }}
        />
        <AdjustmentSlider
          label="Surface Detail"
          hint="Fine texture without changing the shape"
          value={strengthSliderPosition(
            settings.detailStrength ?? 1,
            maxSurfaceDetailStrength
          )}
          min={-1}
          unit=""
          onChange={(position) =>
            set({
              detailStrength: strengthFromSlider(
                position,
                maxSurfaceDetailStrength
              ),
            })
          }
        />
        <AdjustmentSlider
          label="Shape Depth"
          hint="Preview depth; adjust for your own model"
          value={strengthSliderPosition(
            baseline.relief ? settings.relief / baseline.relief : 1,
            maxMaterialRelief
          )}
          min={-1}
          unit=""
          onChange={(position) =>
            set({
              relief:
                baseline.relief *
                strengthFromSlider(position, maxMaterialRelief),
            })
          }
        />
        {settings.material === 'stone-wall' && (
          <>
            <AdjustmentSlider
              label="Moss Coverage"
              hint="Bare stone → mossy patches"
              value={stone.moss}
              defaultValue={stoneWallDefaults.moss}
              onChange={(moss) => set({ stoneWall: { ...stone, moss } })}
            />
            <AdjustmentSlider
              label="Edge Wear"
              hint="Clean edges → chipped edges"
              value={stone.wear}
              defaultValue={stoneWallDefaults.wear}
              onChange={(wear) => set({ stoneWall: { ...stone, wear } })}
            />
          </>
        )}
      </fieldset>
      <fieldset className="appearance-section appearance-pattern">
        <legend>
          <span>Pattern</span>
          <Button
            variant="outline"
            size="sm"
            onClick={onShufflePosition}
            title="Randomly shift the texture position"
            className="shuffle-position"
          >
            <Shuffle size={14} />
            Shuffle Position
          </Button>
        </legend>
        <AdjustmentSlider
          label="Pattern Scale"
          hint="Preview tiling; images keep their detail"
          value={settings.repeats / baseline.repeats}
          min={1 / 6}
          max={6}
          scale={1}
          unit="×"
          choices={patterns}
          defaultValue={1}
          onChange={(multiplier) =>
            set({ repeats: baseline.repeats * multiplier })
          }
        />
        <fieldset
          className="texture-rotation"
          title="Rotation is saved in the texture export settings."
        >
          <legend>Texture Rotation</legend>
          <div>
            {([0, 90, 180, 270] as const).map((rotation) => (
              <button
                key={rotation}
                type="button"
                aria-pressed={settings.rotation === rotation}
                onClick={() => set({ rotation })}
              >
                {rotation}°
              </button>
            ))}
          </div>
        </fieldset>
        <p className="control-hint appearance-pattern-hint">
          Rotation is saved in the texture export settings.
        </p>
      </fieldset>
    </div>
  );
}
