import { LoginWrapper } from '@/components/auth/login-wrapper';
import { LocaleLink } from '@/i18n/navigation';
import { Routes } from '@/routes';
import {
  AI_TEXTURE_IMAGE_TYPES,
  AI_TEXTURE_MAX_PROMPT_LENGTH,
  AI_TEXTURE_UPLOAD_HINT,
  getAiTextureImageError,
  getAiTexturePromptError,
} from '@/lib/textures/ai-texture-input-rules';
import { aiTextureCreditCosts } from '@/lib/textures/ai-texture-pricing';
import { ImagePlus } from 'lucide-react';
import { useId, useState } from 'react';
import { TextureGenerateButton } from './texture-generate-button';
import type { useAiTextureGeneration } from './use-ai-texture-generation';
import { usePreparedTextureImage } from './use-prepared-texture-image';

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
}: {
  method: Exclude<GenerationMethod, 'selection'>;
  generation: ReturnType<typeof useAiTextureGeneration>;
  portalContainer?: HTMLElement | null;
}) {
  const inputId = useId();
  const image = usePreparedTextureImage();
  const { file } = image;
  const [prompt, setPrompt] = useState('');
  const [inputError, setInputError] = useState<string>();
  const copy = inputCopy[method];

  function submitGeneration() {
    const error =
      getAiTexturePromptError(prompt) ??
      (method === 'description' ? undefined : getAiTextureImageError(file));
    setInputError(error);
    if (!error) void generation.generate(method, prompt, file);
  }

  const action = (
    <TextureGenerateButton
      cost={aiTextureCreditCosts[method]}
      status={
        image.preparing ? 'preparing' : generation.busy ? 'generating' : 'ready'
      }
      disabled={
        generation.checkingSession || generation.busy || image.preparing
      }
      onClick={generation.session ? submitGeneration : undefined}
    />
  );

  return (
    <section className="texture-description" aria-label={copy.action}>
      <div className="generation-input-body">
        <div className="generation-example">
          <p id={`${inputId}-hint`}>{copy.hint}</p>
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
                disabled={generation.busy}
                onChange={(event) => {
                  const selected = event.currentTarget.files?.[0];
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
              disabled={generation.busy}
              onChange={(event) => {
                setPrompt(event.currentTarget.value);
                setInputError(undefined);
              }}
            />
          </div>
        )}
      </div>
      <div className="generation-account" aria-live="polite">
        {generation.busy && <p>Generation may take a few minutes.</p>}
        {inputError || image.error || generation.error ? (
          <p role="alert">{inputError || image.error || generation.error}</p>
        ) : generation.session ? (
          <p>
            {generation.balance !== undefined
              ? `Balance: ${generation.balance} credits. `
              : ''}
            <LocaleLink href={Routes.SettingsCredits}>
              Manage credits
            </LocaleLink>
          </p>
        ) : null}
      </div>
      <div className="generation-submit">
        {generation.session ? (
          action
        ) : (
          <LoginWrapper
            mode="modal"
            asChild
            callbackUrl="/#generator"
            portalContainer={portalContainer}
          >
            {action}
          </LoginWrapper>
        )}
      </div>
    </section>
  );
}
