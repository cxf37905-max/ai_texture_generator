import { TextureGeneratorLink } from '@/components/layout/texture-generator-link';
import { buttonVariants } from '@/components/ui/button';
import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  Download,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { TextureAdjustmentExamples } from './homepage-adjustment-examples';
import { textureHomepage as copy } from './homepage-copy';
import { HomepagePricing } from './homepage-pricing';
import { TextureExportGuide, TexturePromptGuide } from './homepage-guides';
import {
  TextureImage,
  ModelPoster,
  ModeIllustration,
} from './homepage-illustrations';
import './homepage-content.css';

function GeneratorLink({
  children,
  secondary = false,
}: {
  children: ReactNode;
  secondary?: boolean;
}) {
  return (
    <TextureGeneratorLink
      className={buttonVariants({
        variant: secondary ? 'outline' : 'default',
        className: 'th-cta',
      })}
    >
      {children}
      <ArrowRight size={16} aria-hidden="true" />
    </TextureGeneratorLink>
  );
}

function MaterialShowcase() {
  return (
    <section
      className="th-section th-showcase"
      aria-labelledby="material-showcase-title"
    >
      <div className="th-section-heading">
        <div>
          <h2 id="material-showcase-title">
            {copy.introduction.title[0]}{' '}
            <span className="th-heading-accent">
              {copy.introduction.title[1]}
            </span>
          </h2>
        </div>
        <p>{copy.introduction.description}</p>
      </div>
      <div className="th-model-gallery">
        <figure>
          <ModelPoster
            image="wood"
            label="Oak veneer on our detailed storage-chest model"
          />
          <figcaption>
            <h3>Wood textures for game props.</h3>
            <p>
              Explore wood grain, color, and finish on furniture and game props.
            </p>
          </figcaption>
        </figure>
        <figure>
          <ModelPoster
            image="metal"
            label="Polished steel on our detailed wheel-rim model"
          />
          <figcaption>
            <h3>Metal textures with the right finish.</h3>
            <p>
              Try polished or worn metal textures on mechanical parts and props.
            </p>
          </figcaption>
        </figure>
        <figure>
          <ModelPoster
            image="leather"
            label="Navy leather on our detailed upholstered-chair model"
          />
          <figcaption>
            <h3>Leather textures with finer detail.</h3>
            <p>
              See how leather grain and patterns look on upholstery and curved
              3D models.
            </p>
          </figcaption>
        </figure>
      </div>
      <p className="th-definition">{copy.introduction.answer}</p>
    </section>
  );
}

function GenerationMethods() {
  return (
    <section
      id="how-it-works"
      className="th-section th-methods"
      aria-labelledby="generation-methods-title"
    >
      <div className="th-section-heading">
        <div>
          <h2 id="generation-methods-title">
            Four ways to{' '}
            <span className="th-heading-accent">generate textures.</span>
          </h2>
        </div>
        <p>
          Start with a library texture, a text description, a flat image, or a
          scene photo. Choose the method that fits the reference you have and
          the texture you want to create.
        </p>
      </div>
      <div className="th-modes">
        {copy.modes.map((mode) => (
          <article key={mode.id} className="th-mode">
            <div className="th-mode-topline">
              <span>
                {mode.number} / {mode.label}
              </span>
            </div>
            <ModeIllustration mode={mode.id} />
            <div className="th-mode-copy">
              <h3>{mode.title}</h3>
              <p>{mode.description}</p>
              <span className="th-mode-access">{mode.access}</span>
            </div>
          </article>
        ))}
      </div>
      <div className="th-steps">
        {copy.steps.map((step, index) => (
          <div key={step.title}>
            <span className="th-step-number">0{index + 1}</span>
            <div>
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="th-free-strip">
        <div>
          <Check size={19} aria-hidden="true" />
          <p>
            <strong>Free texture selection.</strong> Unlimited generations. No
            sign-up.
          </p>
        </div>
        <GeneratorLink>Try the free generator</GeneratorLink>
      </div>
    </section>
  );
}

function MaterialAdjustments() {
  return (
    <section
      className="th-section th-adjust"
      aria-labelledby="material-adjustments-title"
    >
      <div className="th-section-heading">
        <div>
          <h2 id="material-adjustments-title">
            Fine-tune your texture{' '}
            <span className="th-heading-accent">before you download.</span>
          </h2>
        </div>
        <p>
          Adjust the look to suit your project. Color, surface detail, and
          roughness changes are saved in the matching texture maps. Pattern
          scale, rotation, position, and shape depth are saved as export
          settings rather than image changes, and may need setup in your 3D
          software.
        </p>
      </div>
      <TextureAdjustmentExamples />
    </section>
  );
}

function MaterialDownloads() {
  return (
    <section
      className="th-section th-download"
      aria-labelledby="texture-download-title"
    >
      <div className="th-section-heading">
        <div>
          <h2 id="texture-download-title">
            1K and 2K PBR texture maps,{' '}
            <span className="th-heading-accent">ready for your project.</span>
          </h2>
        </div>
        <p>
          PBR texture maps work together to describe how a surface looks under
          light. Choose 1K (1024 × 1024) or 2K (2048 × 2048) for AI generation.
          Inspect the 2D maps alongside the 3D preview, then download the
          available files.
        </p>
      </div>
      <div className="th-download-layout">
        <div className="th-download-preview">
          <ModelPoster
            image="brick"
            label="Red brick texture on the website’s architectural pedestal model"
          />
          <div>
            <span>One texture set.</span>
            <strong>Different maps working together.</strong>
          </div>
        </div>
        <div className="th-map-grid">
          {copy.maps.map((map) => (
            <figure key={map.name}>
              <TextureImage
                name={map.image}
                alt={`${map.name} map from the same red brick texture set`}
              />
              <figcaption>
                <h3>{map.name}</h3>
                <p>{map.description}</p>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
      <div className="th-download-note">
        <Download size={18} aria-hidden="true" />
        <p>
          Download texture images on their own or choose a software-specific
          texture export. Available maps depend on the texture; some also
          include metalness or ambient occlusion.
        </p>
      </div>
    </section>
  );
}

function SoftwareWorkflows() {
  return (
    <section
      id="workflows"
      className="th-section th-workflows"
      aria-labelledby="software-workflows-title"
    >
      <div className="th-section-heading">
        <div>
          <h2 id="software-workflows-title">
            Textures for Blender,{' '}
            <span className="th-heading-accent">Unity, and Unreal Engine.</span>
          </h2>
        </div>
        <p>
          Create textures for Blender, Unity, and Unreal Engine. Choose the
          matching export, then adjust the texture setup for your own model and
          scene.
        </p>
      </div>
      <div className="th-software-list">
        {copy.workflows.map((workflow) => (
          <article key={workflow.name}>
            <div className="th-software-heading">
              <span className="th-software-mark" aria-hidden="true">
                {workflow.mark}
              </span>
              <div>
                <h3>{workflow.name}</h3>
                <span>{workflow.format}</span>
              </div>
              <ArrowDown size={19} aria-hidden="true" />
            </div>
            <p>{workflow.description}</p>
            <p className="th-software-steps">{workflow.steps}</p>
          </article>
        ))}
      </div>
      <div className="th-workflow-footer">
        <p>
          Prefer your own setup? Download <strong>Texture images (ZIP)</strong>{' '}
          and connect the maps yourself.
        </p>
        <GeneratorLink secondary>Create a texture</GeneratorLink>
      </div>
    </section>
  );
}

function MaterialFaq() {
  return (
    <section
      id="faq"
      className="th-section th-faq"
      aria-labelledby="texture-faq-title"
    >
      <div className="th-section-heading">
        <div>
          <h2 id="texture-faq-title">
            AI Texture Generator{' '}
            <span className="th-heading-accent">questions.</span>
          </h2>
        </div>
      </div>
      <div className="th-faq-items">
        {copy.faq.map(({ question, answer }, index) => (
          <details key={question} open={index === 0}>
            <summary>
              <h3>{question}</h3>
              <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function HomepageClosing() {
  return (
    <section className="th-finish" aria-labelledby="next-material-title">
      <div>
        <div className="th-section-heading">
          <div>
            <h2 id="next-material-title">
              What’s your next{' '}
              <span className="th-heading-accent">texture going to be?</span>
            </h2>
          </div>
          <p>Choose a texture. Write a prompt. Bring an image reference.</p>
        </div>
        <GeneratorLink>Start creating</GeneratorLink>
        <span className="th-finish-note">Free. No sign-up needed.</span>
      </div>
    </section>
  );
}

export function HomepageContent() {
  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'AI Texture Generator',
      url: 'https://aitexture-generator.com/',
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Web',
      description: copy.introduction.answer,
      featureList: [
        'Free texture selection',
        'Text-to-texture generation',
        'Image-to-texture generation',
        'Photo surface extraction',
        '3D texture preview',
        'PBR texture maps and software-specific exports',
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: copy.faq.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    },
  ];
  return (
    <div className="texture-home-content">
      <script type="application/ld+json">
        {JSON.stringify(structuredData).replace(/</g, '\\u003c')}
      </script>
      <MaterialShowcase />
      <GenerationMethods />
      <TexturePromptGuide />
      <MaterialAdjustments />
      <MaterialDownloads />
      <TextureExportGuide />
      <SoftwareWorkflows />
      <HomepagePricing />
      <MaterialFaq />
      <HomepageClosing />
    </div>
  );
}
