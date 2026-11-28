import {
  Select,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { TextureExportTarget } from '@/lib/textures/material-presets';
import { Select as SelectPrimitive } from 'radix-ui';
import { useId } from 'react';

const exportTargets = [
  { value: 'blender', label: 'Blender (ZIP)' },
  { value: 'unity', label: 'Unity (Built-in)' },
  { value: 'unity-urp', label: 'Unity (URP)' },
  { value: 'unreal', label: 'Unreal Engine 5.6 (GLB + Textures)' },
  { value: 'textures', label: 'Texture Images (ZIP)' },
] as const satisfies readonly { value: TextureExportTarget; label: string }[];

export function TextureExportSelect({
  value,
  onChange,
  portalContainer,
}: {
  value: TextureExportTarget;
  onChange: (target: TextureExportTarget) => void;
  portalContainer?: HTMLElement | null;
}) {
  const inputId = useId();

  function selectTarget(next: string) {
    const target = exportTargets.find(({ value }) => value === next);
    if (!target) throw new Error(`Unknown export target: ${next}.`);
    onChange(target.value);
  }

  return (
    <div className="export-selects">
      <label htmlFor={inputId}>
        <span>Use In</span>
        <Select value={value} onValueChange={selectTarget}>
          <SelectTrigger
            id={inputId}
            aria-label="Target Software"
            className="export-target-trigger"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectPrimitive.Portal container={portalContainer}>
            <SelectPrimitive.Content
              className="studio-picker-popover export-target-popover"
              position="popper"
              align="end"
              sideOffset={4}
              collisionPadding={8}
            >
              <SelectPrimitive.Viewport>
                {exportTargets.map(({ value, label }) => (
                  <SelectItem
                    key={value}
                    value={value}
                    className="export-target-option"
                  >
                    {label}
                  </SelectItem>
                ))}
              </SelectPrimitive.Viewport>
            </SelectPrimitive.Content>
          </SelectPrimitive.Portal>
        </Select>
      </label>
    </div>
  );
}
