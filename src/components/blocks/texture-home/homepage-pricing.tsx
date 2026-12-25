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
            <span className="th-heading-accent">Create more with credits.</span>
          </h2>
        </div>
        <p>
          The texture generator is free and unlimited in From Selection. Choose
          a monthly or yearly plan to generate textures from text or images.
        </p>
      </div>
      <div id="pricing" className="th-pricing-anchor">
        <PricingTable className="th-pricing-plans" />
      </div>
    </section>
  );
}
