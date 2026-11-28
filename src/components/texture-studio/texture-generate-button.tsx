import { Button } from '@/components/ui/button';
import { LoaderCircle, Sparkles } from 'lucide-react';
import { type ComponentProps, useId } from 'react';

type GenerateButtonStatus = 'ready' | 'preparing' | 'generating';

const labels: Record<GenerateButtonStatus, string> = {
  ready: 'Generate',
  preparing: 'Preparing image…',
  generating: 'Generating…',
};

export function TextureGenerateButton({
  cost,
  status = 'ready',
  ...props
}: Omit<ComponentProps<typeof Button>, 'children' | 'type' | 'className'> & {
  cost: number;
  status?: GenerateButtonStatus;
}) {
  const id = useId();
  const labelId = `${id}-label`;
  const priceId = `${id}-price`;
  return (
    <Button
      {...props}
      type="button"
      className="studio-generate"
      aria-labelledby={labelId}
      aria-describedby={priceId}
    >
      <span className="studio-generate-action">
        {status === 'ready' ? (
          <Sparkles aria-hidden="true" />
        ) : (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        )}
        <span id={labelId} className="studio-generate-label">
          {labels[status]}
        </span>
      </span>
      <span id={priceId} className="studio-generate-price">
        {cost === 0 ? 'Free' : `${cost} credits`}
      </span>
    </Button>
  );
}
