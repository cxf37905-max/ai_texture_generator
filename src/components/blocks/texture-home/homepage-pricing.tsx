import { PricingTable } from '@/components/pricing/pricing-table';

export function HomepagePricing() {
  return (
    <section
      className="th-section th-pricing"
      aria-labelledby="texture-pricing-title"
    >
      <div className="th-section-heading">
        <div>
          <h2 id="texture-pricing-title">
            Start free.{' '}
            <span id="pricing" className="th-pricing-anchor th-heading-accent">
              Create more with credits.
            </span>
          </h2>
        </div>
        <p>
          The texture generator is free and unlimited in From Selection. Choose
          a monthly plan when you want AI-generated textures from your own text,
          images, and photos.
        </p>
      </div>
      <PricingTable className="th-pricing-plans" />
    </section>
  );
}
