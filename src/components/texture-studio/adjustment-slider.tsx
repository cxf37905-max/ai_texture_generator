import { useId, useRef, useState } from 'react';
import { Slider } from '@/components/ui/slider';
import { snapSliderToDefault } from './adjustment-slider-values';

export function AdjustmentSlider({
  label,
  hint,
  value,
  min = 0,
  max = 1,
  step = 0.01,
  scale = 100,
  offset = 0,
  unit = '',
  defaultValue = 0,
  choices,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  scale?: number;
  offset?: number;
  unit?: string;
  defaultValue?: number;
  choices?: readonly number[];
  onChange: (value: number) => void;
}) {
  const id = useId();
  const [typed, setTyped] = useState<string | null>(null);
  const dragging = useRef(false);
  const sliderMin = choices ? 0 : min;
  const sliderMax = choices ? choices.length - 1 : max;
  const sliderDefault = choices ? choices.indexOf(defaultValue) : defaultValue;
  const shown = Number((value * scale + offset).toFixed(3));
  function commit() {
    const number = Number(typed);
    setTyped(null);
    if (typed === null || typed.trim() === '' || !Number.isFinite(number))
      return;
    const next = Math.max(min, Math.min(max, (number - offset) / scale));
    onChange(
      choices
        ? choices.reduce((closest, choice) =>
            Math.abs(choice - next) < Math.abs(closest - next)
              ? choice
              : closest
          )
        : next
    );
  }
  return (
    <div className="studio-control">
      <div className="control-label">
        <label htmlFor={id} title={hint}>
          {label}
        </label>
        <div className="control-number">
          <input
            id={id}
            aria-describedby={`${id}-hint`}
            type="number"
            min={min * scale + offset}
            max={max * scale + offset}
            step={choices ? 'any' : step * scale}
            value={typed ?? shown}
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => setTyped(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur();
              if (event.key === 'Escape') {
                event.preventDefault();
                setTyped(null);
              }
            }}
          />
          {unit && <span aria-hidden="true">{unit}</span>}
        </div>
      </div>
      <Slider
        aria-label={label}
        aria-describedby={`${id}-hint`}
        aria-valuetext={`${shown}${unit}`}
        min={sliderMin}
        max={sliderMax}
        step={choices ? 1 : step}
        value={[choices ? choices.indexOf(value) : value]}
        onPointerDownCapture={() => {
          dragging.current = true;
        }}
        onPointerUpCapture={() => {
          dragging.current = false;
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
        onKeyDownCapture={() => {
          dragging.current = false;
        }}
        onValueChange={([next]) => {
          const snapped = dragging.current
            ? snapSliderToDefault(next, sliderMin, sliderMax, sliderDefault)
            : next;
          setTyped(null);
          onChange(choices ? choices[snapped] : snapped);
        }}
      />
      <span className="control-hint" id={`${id}-hint`}>
        {hint}
      </span>
    </div>
  );
}
