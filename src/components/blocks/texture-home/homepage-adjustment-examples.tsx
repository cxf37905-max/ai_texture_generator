import Image from 'next/image';

const imageRoot = '/images/texture-home';

const adjustmentExamples = [
  {
    id: 'color',
    title: 'Change the texture color.',
    description:
      'Give the leather a new color while keeping its visible grain.',
    before: 'Original color',
    after: 'Adjusted color',
    beforeAlt: 'Original warm brown calfskin texture on the chair model',
    afterAlt: 'The same calfskin chair with an adjusted darker color',
  },
  {
    id: 'detail',
    title: 'Bring out fine texture details.',
    description:
      'Look closely at the chest lid to compare the wood grain before and after increasing Surface Detail.',
    before: 'Original surface detail',
    after: 'Stronger surface detail',
    beforeAlt:
      'Close view of the oak chest lid with its original surface detail',
    afterAlt:
      'Close view of the oak chest lid with stronger wood grain and grooves',
  },
  {
    id: 'roughness',
    title: 'Adjust roughness and reflections.',
    description:
      'Make the aluminum surface smoother to bring out sharper reflections.',
    before: 'Original finish',
    after: 'Smoother finish',
    beforeAlt:
      'Aluminum wheel rim with its original roughness and soft reflections',
    afterAlt: 'Aluminum wheel rim with lower roughness and sharper reflections',
  },
  {
    id: 'scale',
    title: 'Set the texture pattern scale.',
    description:
      'Compare the stony soil at 1× and 2× to choose how large the stones and repeating pattern appear.',
    before: 'Pattern scale · 1×',
    after: 'Pattern scale · 2×',
    beforeAlt: 'Dry stony soil texture on the rock model at pattern scale 1×',
    afterAlt:
      'The same dry stony soil texture with a finer pattern at scale 2×',
  },
  {
    id: 'rotation',
    title: 'Rotate the texture pattern.',
    description:
      'Turn the blue-and-white striped texture by 90° to change the pattern direction on the same model.',
    before: 'Texture rotation · 0°',
    after: 'Texture rotation · 90°',
    beforeAlt:
      'Blue-and-white knitted texture with horizontal stripes at 0 degrees',
    afterAlt:
      'The same knitted texture rotated 90 degrees to create vertical stripes',
  },
] as const;

export function TextureAdjustmentExamples() {
  return (
    <div className="th-adjust-examples">
      {adjustmentExamples.map((example) => (
        <article className="th-adjust-example" key={example.id}>
          <div className="th-adjust-example-copy">
            <h3>{example.title}</h3>
            <p>{example.description}</p>
          </div>
          <div className={`th-adjust-pair th-adjust-${example.id}`}>
            {(['before', 'after'] as const).map((state) => (
              <figure key={state}>
                <Image
                  src={`${imageRoot}/adjust-${example.id}-${state}.webp?v=2`}
                  unoptimized
                  alt={
                    state === 'before' ? example.beforeAlt : example.afterAlt
                  }
                  width={1056}
                  height={792}
                  sizes="(max-width: 760px) 44vw, 354px"
                />
                <figcaption>{example[state]}</figcaption>
              </figure>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}
