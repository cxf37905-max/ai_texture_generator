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
  function switchModel(direction: -1 | 1) {
    const next =
      (index + direction + aiPreviewModels.length) % aiPreviewModels.length;
    onChange(aiPreviewModels[next].id);
  }
  return (
    <nav className="ai-model-navigation" aria-label="Preview Models">
      <button
        type="button"
        aria-label="Previous Model"
        onClick={() => switchModel(-1)}
      >
        <ChevronLeft size={22} aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Next Model"
        onClick={() => switchModel(1)}
      >
        <ChevronRight size={22} aria-hidden="true" />
      </button>
    </nav>
  );
}
