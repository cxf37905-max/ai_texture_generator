import { Sparkles } from 'lucide-react';

const promptExamples = [
  {
    surface: 'Wooden game props',
    prompt:
      'Old oak planks, warm brown grain, shallow scratches, and darker edges.',
    reason: 'Names the wood, its color, and the wear that should be visible.',
  },
  {
    surface: 'Fantasy stone walls',
    prompt:
      'Hand-painted gray stone bricks with chipped corners and small patches of moss in the joints.',
    reason: 'Adds an art style and puts the moss in a specific place.',
  },
  {
    surface: 'Sci-fi metal panels',
    prompt:
      'Dark brushed steel panels with horizontal grain, narrow seams, and light surface wear.',
    reason:
      'Describes the pattern direction and the finish without adding a whole scene.',
  },
  {
    surface: 'Fabric and upholstery',
    prompt:
      'Cream woven linen with coarse natural fibers and a soft matte finish.',
    reason: 'Describes the weave and how the surface should catch the light.',
  },
];

export function TexturePromptGuide() {
  return (
    <section
      className="th-section th-prompt-guide"
      aria-labelledby="texture-prompt-guide-title"
    >
      <div className="th-section-heading">
        <div>
          <h2 id="texture-prompt-guide-title">
            How to write texture prompts{' '}
            <span className="th-heading-accent">for better results.</span>
          </h2>
        </div>
        <p>
          Start with the texture you want, such as oak, brick, steel, or linen.
          Add its main color and one or two details: worn edges, a fine grain,
          shallow cracks, or a smooth finish. If the art style matters, say so.
          “Hand-painted stone bricks” and “realistic stone bricks” point toward
          different results. Avoid mixing several finishes that pull in opposite
          directions.
        </p>
      </div>
      <div className="th-prompt-table">
        <table>
          <caption className="sr-only">
            Texture prompt examples for game props, environments, metal, and
            fabric
          </caption>
          <thead>
            <tr>
              <th scope="col">What you need</th>
              <th scope="col">A prompt to start with</th>
              <th scope="col">Why it helps</th>
            </tr>
          </thead>
          <tbody>
            {promptExamples.map((example) => (
              <tr key={example.surface}>
                <th scope="row">{example.surface}</th>
                <td>“{example.prompt}”</td>
                <td>{example.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="th-guide-columns">
        <article>
          <h3>Generate a texture from a flat image</h3>
          <p>
            Pick a front-facing image where the texture fills the frame. A close
            view of wooden boards gives a clearer starting point than a whole
            furnished room. Then describe what you want to change: “Keep the
            wood grain, make it dark brown, and add light scratches.” Strong
            shadows, reflections, and large objects hiding the surface can make
            the reference harder to read.
          </p>
        </article>
        <article>
          <h3>Extract a texture from a scene photo</h3>
          <p>
            Choose From Any Image when the surface is part of a larger photo.
            Describe the surface and its location, such as “the pale wooden
            floor in front of the sofa” or “the red brick wall behind the
            chair.” If the photo contains several similar surfaces, be specific
            about which one you mean. This gives the generator a clearer target
            than “use the wood.”
          </p>
        </article>
      </div>
      <div className="th-guide-note">
        <Sparkles size={22} aria-hidden="true" />
        <p>
          <strong>Don’t worry if your prompt isn’t perfect.</strong> We
          automatically optimize description prompts after you submit them. Just
          tell us what matters to you. If the texture is close, try the color
          and surface controls. For a different pattern or texture, start a new
          request and describe the change you want.
        </p>
      </div>
    </section>
  );
}

const exportAdjustments = [
  {
    adjustment: 'Color, brightness & saturation',
    image: 'Included in the base-color image.',
    setup:
      'Use the downloaded image without applying the same color change twice.',
  },
  {
    adjustment: 'Roughness & surface detail',
    image: 'Included in the matching maps when they exist.',
    setup:
      'Connect the roughness and normal maps to the matching inputs in your 3D software.',
  },
  {
    adjustment: 'Pattern scale, rotation & position',
    image: 'The original tile and image detail are preserved.',
    setup: 'Saved as export settings. Support varies by software and shader.',
  },
  {
    adjustment: 'Shape depth',
    image: 'The height image keeps its original height information.',
    setup:
      'Depth is stored as an export setting. Set its strength for your model.',
  },
];

export function TextureExportGuide() {
  return (
    <section
      className="th-section th-export-guide"
      aria-labelledby="texture-export-guide-title"
    >
      <div className="th-section-heading">
        <div>
          <h2 id="texture-export-guide-title">
            What your texture{' '}
            <span className="th-heading-accent">download includes.</span>
          </h2>
        </div>
        <p>
          Your texture download includes images and settings. The images hold
          color and surface detail; the settings tell your 3D software how to
          display them. Knowing which adjustments change the images helps you
          keep the look you chose when you move to your own model.
        </p>
      </div>
      <div className="th-prompt-table">
        <table>
          <caption className="sr-only">
            Which texture adjustments are included in images and which are saved
            as settings
          </caption>
          <thead>
            <tr>
              <th scope="col">Your adjustment</th>
              <th scope="col">In the texture images</th>
              <th scope="col">In your texture setup</th>
            </tr>
          </thead>
          <tbody>
            {exportAdjustments.map((row) => (
              <tr key={row.adjustment}>
                <th scope="row">{row.adjustment}</th>
                <td>{row.image}</td>
                <td>{row.setup}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="th-transfer-checks">
        <article>
          <span>01</span>
          <h3>Check seamless texture tiling</h3>
          <p>
            Choose 1K (1024 × 1024) or 2K (2048 × 2048) for AI generation.
            Repeating a texture more often on a model does not make the image
            larger or add more pixels. It changes how much of the surface each
            repeat covers. Check a large area for visible joins and repeating
            marks. A seamless texture should have no visible join at its tile
            edges. Judge your texture at the distance players or viewers will
            actually see it.
          </p>
        </article>
        <article>
          <span>02</span>
          <h3>Use the right maps together</h3>
          <p>
            Base color holds the visible pattern. Normal and roughness maps
            control how its detail responds to light. Keep their tiling and
            position aligned so cracks and worn patches line up. A purple normal
            map is surface information, not a color overlay. If dents look
            raised after import, check whether your software expects the OpenGL
            or DirectX normal convention.
          </p>
        </article>
        <article>
          <span>03</span>
          <h3>Set depth for your own shape</h3>
          <p>
            A height map can describe brick joints or rough ground, but visible
            displacement also depends on the model and renderer. A large ground
            plane can use more depth than a thin strap or a small handle. Start
            low and increase it while looking at the outline. Use normal detail
            for fine texture and reserve shape depth for larger changes.
          </p>
        </article>
      </div>
      <div className="th-guide-note">
        <Sparkles size={22} aria-hidden="true" />
        <p>
          The preview models help you compare surfaces before exporting. Your
          own model still needs a suitable texture layout, often called UVs, so
          the images know where to go. Follow the included download
          instructions, check the result under your scene lighting, and adjust
          its scale for the object. A texture that reads well on a small prop
          may need a different repeat on a full wall.
        </p>
      </div>
    </section>
  );
}
