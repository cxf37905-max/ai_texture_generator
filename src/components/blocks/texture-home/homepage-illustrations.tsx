import { ArrowRight, Check, FileImage, Package, Sparkles } from 'lucide-react';
import Image from 'next/image';
import type { textureHomepage as copy } from './homepage-copy';
const assetRoot = '/images/texture-home';
export function TextureImage({
  name,
  alt,
  className = '',
}: {
  name: string;
  alt: string;
  className?: string;
}) {
  return (
    <Image
      src={`${assetRoot}/${name}.webp?v=2`}
      unoptimized
      alt={alt}
      width={800}
      height={800}
      sizes="(max-width: 640px) 45vw, 260px"
      className={className}
    />
  );
}

export function ModelPoster({
  image,
  label,
}: {
  image: 'wood' | 'metal' | 'brick' | 'leather';
  label: string;
}) {
  return (
    <Image
      className="th-model-poster"
      unoptimized
      src={`${assetRoot}/${image}-model.webp?v=2`}
      alt={label}
      width={1600}
      height={1320}
      sizes="(max-width: 640px) 90vw, (max-width: 1000px) 46vw, 420px"
    />
  );
}

export function ModeIllustration({
  mode,
}: {
  mode: (typeof copy.modes)[number]['id'];
}) {
  if (mode === 'selection')
    return (
      <div className="th-mode-art th-selection-art">
        <div className="th-selection-samples">
          {['oak', 'brick', 'metal', 'fabric'].map((name, index) => (
            <div key={name} className={index === 0 ? 'is-selected' : ''}>
              <TextureImage name={name} alt={name} />
              {index === 0 && <Check size={12} aria-hidden="true" />}
            </div>
          ))}
        </div>
        <ArrowRight className="th-flow-arrow" size={20} aria-hidden="true" />
        <ModelPoster
          image="wood"
          label="Oak texture on the website’s storage-chest model"
        />
      </div>
    );
  if (mode === 'description')
    return (
      <div className="th-mode-art th-description-art">
        <div className="th-prompt-example">
          <Sparkles size={19} aria-hidden="true" />
          <p>Realistic aged red brick wall texture with light surface wear.</p>
          <span>A few words. Your direction.</span>
        </div>
        <ArrowRight className="th-flow-arrow" size={20} aria-hidden="true" />
        <ModelPoster
          image="brick"
          label="Dark red brick texture on our pedestal model, with shape depth set to 39"
        />
      </div>
    );
  if (mode === 'image')
    return (
      <div className="th-mode-art th-image-art">
        <figure>
          <TextureImage
            name="oak-pack-color"
            alt="Front-facing oak plank texture reference"
          />
          <figcaption>One texture image</figcaption>
        </figure>
        <ArrowRight className="th-flow-arrow" size={20} aria-hidden="true" />
        <div className="th-texture-package">
          <div className="th-package-heading">
            <Package size={14} aria-hidden="true" />
            <strong>Full PBR texture pack</strong>
          </div>
          <div className="th-package-maps">
            {[
              { image: 'oak-pack-color', label: 'Base Color' },
              { image: 'oak-normal', label: 'Normal' },
              { image: 'oak-roughness', label: 'Roughness' },
              { image: 'oak-height', label: 'Height' },
            ].map(({ image, label }) => (
              <div key={image}>
                <TextureImage name={image} alt={`${label} wood texture map`} />
                <span>{label}</span>
              </div>
            ))}
            <div>
              <span className="th-package-file">
                <FileImage size={20} aria-hidden="true" />
              </span>
              <span>Metalness</span>
            </div>
            <div className="th-package-format">
              <Package size={20} aria-hidden="true" />
              <span>1K / 2K · ZIP</span>
            </div>
          </div>
        </div>
      </div>
    );
  return (
    <div className="th-mode-art th-photo-art">
      <div className="th-photo-scene">
        <Image
          src={`${assetRoot}/photo-reference.webp`}
          width={900}
          height={600}
          sizes="(max-width: 640px) 90vw, 340px"
          alt="A room photo showing a red brick wall behind a chair and a pale wooden floor in front of it"
        />
        <div className="th-photo-surface th-photo-wall" aria-hidden="true" />
        <div className="th-photo-surface th-photo-floor" aria-hidden="true" />
      </div>
      <div className="th-photo-examples">
        <div>
          <Sparkles size={19} aria-hidden="true" />
          <p>“Use the red brick wall behind the chair.”</p>
        </div>
        <div>
          <Sparkles size={19} aria-hidden="true" />
          <p>“Use the wooden floor in front of the chair.”</p>
        </div>
      </div>
    </div>
  );
}
