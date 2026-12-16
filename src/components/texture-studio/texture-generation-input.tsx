import { LoginWrapper } from '@/components/auth/login-wrapper';
import { Button } from '@/components/ui/button';
import { getBaseUrl } from '@/lib/urls';
import { useMounted } from '@/hooks/use-mounted';
import {
  discardTextureLoginDraft,
  saveTextureLoginDraft,
  type TextureLoginDraft,
} from '@/lib/textures/texture-login-draft';
import {
  AI_TEXTURE_IMAGE_TYPES,
  AI_TEXTURE_MAX_PROMPT_LENGTH,
  AI_TEXTURE_UPLOAD_HINT,
  getAiTextureImageError,
  getAiTexturePromptError,
} from '@/lib/textures/ai-texture-input-rules';
import { aiTextureCredits } from '@/lib/textures/ai-texture-pricing';
import type { AiTextureResolution } from '@/lib/textures/ai-texture-types';
import { ImagePlus } from 'lucide-react';
import { useId, useState, type MouseEvent } from 'react';
import dynamic from 'next/dynamic';
import { TextureGenerateButton } from './texture-generate-button';
import type { useAiTextureGeneration } from './use-ai-texture-generation';
import { usePreparedTextureImage } from './use-prepared-texture-image';

const CreditsPurchaseDialog = dynamic(() =>
  import('@/components/pricing/credits-purchase-dialog').then(
    (module) => module.CreditsPurchaseDialog
  )
);

export const generationMethods = [
  { id: 'selection', label: 'From Selection' },
  { id: 'description', label: 'From Description' },
  { id: 'image', label: 'From Flat Image' },
  { id: 'photo', label: 'From Any Image' },
] as const;

export type GenerationMethod = (typeof generationMethods)[number]['id'];

const inputCopy = {
  description: {
    hint: 'Describe the texture you want and its surface details. We’ll automatically optimize your prompt after you submit it.',
    prompt: 'Texture prompt',
    placeholder:
      'Ancient dark gray runic bricks with cracked surfaces and glowing blue runes carved into them.',
    action: 'Generate from description',
  },
  image: {
    hint: 'Upload a texture image photographed from the front. Make sure the texture fills the entire frame, then describe your requirements. For example, upload a wood grain image and write “Dark brown old wooden planks with added scratches and wear.”',
    upload: 'Upload a flat texture image',
    prompt: 'Requirements',
    placeholder: 'Dark brown old wooden planks with added scratches and wear.',
    action: 'Generate from flat image',
  },
  photo: {
    hint: 'Upload any photo, then describe which surface in the photo you want to use to generate a texture. For example: “Use the pale wooden floor in front of the sofa.”',
    upload: 'Upload a photo',
    prompt: 'Which surface should we extract?',
    placeholder: 'The pale wooden floor in front of the sofa.',
    action: 'Generate from any image',
  },
} as const;

export function TextureGenerationInput({
  method,
  generation,
  portalContainer,
  initialDraft,
  active = true,
}: {
  method: Exclude<GenerationMethod, 'selection'>;
  generation: ReturnType<typeof useAiTextureGeneration>;
  portalContainer?: HTMLElement | null;
  initialDraft?: TextureLoginDraft;
  active?: boolean;
}) {
  const inputId = useId();
  const mounted = useMounted();
  const displaySession = mounted ? generation.session : null;
  const image = usePreparedTextureImage(initialDraft);
  const { file } = image;
  const [prompt, setPrompt] = useState(initialDraft?.prompt ?? '');
  const [resolution, setResolution] = useState<AiTextureResolution>(
    initialDraft?.resolution ?? 1024
  );
  const requiredCredits = aiTextureCredits(method, resolution);
  const [inputError, setInputError] = useState<string>();
  const [savingDraft, setSavingDraft] = useState(false);
  const [callbackUrl, setCallbackUrl] = useState(
    `${getBaseUrl()}/#texture-generator`
  );
  const copy = inputCopy[method];
  const duplicatePending =
    generation.duplicateInput &&
    generation.duplicateInput.prompt.trim() === prompt.trim() &&
    generation.duplicateInput.resolution === resolution &&
    generation.duplicateInput.file === file;
  const generationFailed = Boolean(
    generation.error ||
      (!generation.checking &&
        !generation.submitting &&
        generation.status === 'failed')
  );

  async function saveInputDraft() {
    await saveTextureLoginDraft({
      method,
      prompt,
      resolution,
      file,
      originalName: image.originalName,
      pathname: window.location.pathname,
    });
  }

  async function prepareLogin() {
    setSavingDraft(true);
    try {
      await saveInputDraft();
      const returnUrl = new URL(
        window.location.pathname + window.location.search,
        getBaseUrl()
      );
      returnUrl.hash = 'texture-generator';
      setCallbackUrl(returnUrl.toString());
      return true;
    } catch {
      setInputError(
        'Unable to save your input before sign-in. Please try again.'
      );
      return false;
    } finally {
      setSavingDraft(false);
    }
  }

  function submitGeneration(
    event: MouseEvent<HTMLButtonElement>,
    allowDuplicate = false
  ) {
    const error =
      getAiTexturePromptError(prompt) ??
      (method === 'description' ? undefined : getAiTextureImageError(file));
    setInputError(error);
    if (!error) {
      const button = event.currentTarget.getBoundingClientRect();
      void generation.generate(
        method,
        prompt,
        file,
        {
          x: button.left + button.width / 2,
          y: button.top + button.height / 2,
        },
        allowDuplicate,
        resolution
      );
    }
  }

  const action = (
    <TextureGenerateButton
      cost={requiredCredits}
      status={image.preparing ? 'preparing' : 'ready'}
      disabled={
        !mounted ||
        generation.checkingSession ||
        image.preparing ||
        savingDraft ||
        generation.checking ||
        generation.submitting
      }
      onClick={displaySession ? (event) => submitGeneration(event) : undefined}
    />
  );

  return (
    <section
      className="texture-description"
      aria-label={copy.action}
      hidden={!active}
      style={active ? undefined : { display: 'none' }}
    >
      <div className="generation-input-body">
        <div className="generation-example">
          <p id={`${inputId}-hint`}>{copy.hint}</p>
          {/* 按平面图说明的实际换行高度占位，切换照片时保持表单对齐。 */}
          {method === 'photo' && (
            <p aria-hidden="true">{inputCopy.image.hint}</p>
          )}
        </div>
        {'upload' in copy && (
          <div className="generation-field">
            <label htmlFor={`${inputId}-image`}>{copy.upload}</label>
            <div className="generation-upload">
              <ImagePlus size={28} aria-hidden="true" />
              <span
                className="generation-upload-name"
                title={image.originalName}
              >
                {image.preparing
                  ? 'Preparing image…'
                  : image.originalName || 'Click to upload an image'}
              </span>
              <span id={`${inputId}-image-limits`} className="generation-hint">
                {AI_TEXTURE_UPLOAD_HINT}
              </span>
              <input
                id={`${inputId}-image`}
                className="generation-image-input"
                type="file"
                accept={AI_TEXTURE_IMAGE_TYPES.join(',')}
                aria-describedby={`${inputId}-image-limits`}
                onChange={(event) => {
                  const selected = event.currentTarget.files?.[0];
                  generation.dismissDuplicate();
                  setInputError(undefined);
                  image.selectImage(selected);
                }}
              />
            </div>
          </div>
        )}
        {'prompt' in copy && (
          <div className="generation-field">
            <label
              htmlFor={`${inputId}-prompt`}
              className={method === 'description' ? 'sr-only' : undefined}
            >
              {copy.prompt}
            </label>
            <textarea
              id={`${inputId}-prompt`}
              aria-describedby={`${inputId}-hint`}
              rows={3}
              placeholder={copy.placeholder}
              value={prompt}
              maxLength={AI_TEXTURE_MAX_PROMPT_LENGTH}
              onChange={(event) => {
                setPrompt(event.currentTarget.value);
                generation.dismissDuplicate();
                setInputError(undefined);
              }}
            />
          </div>
        )}
      </div>
      <fieldset className="generation-resolution">
        <legend>
          Resolution
          <span aria-hidden="true">
            {resolution} × {resolution}
          </span>
        </legend>
        <div className="generation-resolution-options">
          {([1024, 2048] as const).map((size) => (
            <label key={size} className="generation-resolution-option">
              <input
                type="radio"
                name={`${inputId}-resolution`}
                value={size}
                checked={resolution === size}
                onChange={() => {
                  setResolution(size);
                  generation.dismissDuplicate();
                }}
              />
              <span className="generation-resolution-content">
                <strong>{size / 1024}K</strong>
                <span>{aiTextureCredits(method, size)} credits</span>
                <span className="sr-only">
                  {size} × {size}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {active && duplicatePending && (
        <div
          className="generation-duplicate"
          aria-live="polite"
          data-duplicate-generation
        >
          <p className="generation-duplicate-title">
            This input is already generating.
          </p>
          <p className="generation-duplicate-cost">
            Generating another uses {requiredCredits} credits.
          </p>
          <div className="generation-duplicate-actions">
            <Button
              type="button"
              variant="outline"
              onClick={generation.dismissDuplicate}
            >
              Back
            </Button>
            <Button
              type="button"
              aria-label="Generate another texture"
              onClick={(event) => submitGeneration(event, true)}
              disabled={
                generation.checking || generation.submitting || image.preparing
              }
            >
              Generate
            </Button>
          </div>
        </div>
      )}
      {active &&
        displaySession &&
        (generation.checking || generation.busy) &&
        !inputError &&
        !image.error &&
        !generationFailed && (
          <output className="generation-waiting" aria-live="polite">
            Generating, this may take a few minutes…
          </output>
        )}
      {(inputError || image.error || generationFailed) && (
        <p role="alert">
          {inputError || image.error || 'Generation failed. Please try again.'}
        </p>
      )}
      <div className="generation-submit">
        {displaySession ? (
          action
        ) : (
          <LoginWrapper
            mode="modal"
            asChild
            callbackUrl={callbackUrl}
            initialView="register"
            beforeOpen={prepareLogin}
            onOpenChange={(open) => {
              if (!open)
                void discardTextureLoginDraft().catch(() => {
                  setInputError(
                    'Unable to clear the saved sign-in input. Please try again.'
                  );
                });
            }}
            portalContainer={portalContainer}
          >
            {action}
          </LoginWrapper>
        )}
      </div>
      {active && generation.session && generation.creditShortfall && (
        <CreditsPurchaseDialog
          open
          onOpenChange={(open) => {
            if (!open) generation.dismissCreditShortfall();
          }}
          userId={generation.session.user.id}
          balance={generation.creditShortfall.balance}
          requiredCredits={generation.creditShortfall.requiredCredits}
          beforeCheckout={saveInputDraft}
          portalContainer={portalContainer}
        />
      )}
    </section>
  );
}
