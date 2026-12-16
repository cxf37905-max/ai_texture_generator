import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  aiPreviewModels,
  type AiPreviewModel,
} from '@/lib/textures/ai-preview-settings';

export function AiModelNavigation({
  value,
  onChange,
}: {
  value: AiPreviewModel;
  onChange: (model: AiPreviewModel) => void;
}) {
  const index = aiPreviewModels.findIndex(({ id }) => id === value);
  function adjacentModel(direction: -1 | 1) {
    const next =
      (index + direction + aiPreviewModels.length) % aiPreviewModels.length;
    return aiPreviewModels[next];
  }
  const previous = adjacentModel(-1);
  const next = adjacentModel(1);
  return (
    <nav className="ai-model-navigation" aria-label="Preview Models">
      <button
        type="button"
        aria-label="Previous Model"
        aria-description={previous.label}
        onClick={() => onChange(previous.id)}
      >
        <ChevronLeft size={20} strokeWidth={2} aria-hidden="true" />
        <span aria-hidden="true">Prev model</span>
      </button>
      <button
        type="button"
        aria-label="Next Model"
        aria-description={next.label}
        onClick={() => onChange(next.id)}
      >
        <ChevronRight size={20} strokeWidth={2} aria-hidden="true" />
        <span aria-hidden="true">Next model</span>
      </button>
    </nav>
  );
}
