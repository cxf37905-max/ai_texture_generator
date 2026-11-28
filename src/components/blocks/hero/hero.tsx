import TextureStudio from '@/components/texture-studio/texture-studio';
import { textureHomepage } from '@/components/blocks/texture-home/homepage-copy';

export default function HeroSection() {
  return (
    <section id="generator" className="texture-home scroll-mt-24">
      <div className="studio-intro">
        <h1 className="studio-eyebrow">
          <span className="status-dot" aria-hidden="true" />
          {textureHomepage.hero.title}
        </h1>
        <p className="studio-lead">
          {textureHomepage.hero.headline[0]} <br className="mobile-break" />
          <span>{textureHomepage.hero.headline[1]}</span>
        </p>
        <p className="studio-description">{textureHomepage.hero.description}</p>
      </div>
      <TextureStudio />
    </section>
  );
}
