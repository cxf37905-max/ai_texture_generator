import { websiteConfig } from '@/config/website';
import {
  aiTextureCreditCosts,
  aiTextureCredits,
} from '@/lib/textures/ai-texture-pricing';

export const textureHomepage = {
  hero: {
    title: 'AI Texture Generator',
    headline: ['Start with an idea.', 'Adjust it until it feels right.'],
    description:
      'Generate textures for 3D models, fine-tune the color, scale, roughness, and depth, then download texture maps for Blender, Unity, or Unreal Engine. No sign-up or login required. Generate and download for free, unlimited.',
  },
  introduction: {
    title: ['AI texture generator', 'for 3D models.'],
    description:
      'Create wood, brick, metal, leather, and fabric textures for props, buildings, clothing, and game environments. Start with a library texture, a description, or an image. Preview your texture on a 3D model, adjust its appearance, and download the maps you need.',
    answer:
      'AI Texture Generator is an online tool for creating 1K or 2K PBR texture maps from text and images. Preview textures on 3D models and download them for Blender, Unity, or Unreal Engine. Texture selection is free and unlimited without an account. Custom AI texture generation uses credits after sign-in.',
  },
  modes: [
    {
      id: 'selection',
      number: '01',
      title: 'Choose a free starting texture.',
      label: 'From Selection',
      description:
        'Browse wood, stone, metal, fabric, and more. Choose a texture, preview it on a 3D model, and adjust its appearance without writing a prompt.',
      cost: 0,
      access: 'Free & unlimited · No sign-up',
    },
    {
      id: 'description',
      number: '02',
      title: 'Generate textures from text.',
      label: 'From Description',
      description:
        'Describe the texture you want, including its color, pattern, and surface details, then choose 1K or 2K. We automatically optimize your prompt before AI texture generation.',
      cost: aiTextureCreditCosts.description,
      access: 'Sign in to generate',
    },
    {
      id: 'image',
      number: '03',
      title: 'Turn one image into a full texture pack.',
      label: 'From Flat Image',
      description:
        'Upload one front-facing texture image and choose 1K or 2K to generate a complete set of PBR maps: base color, normal, roughness, height, and metalness. Add requirements to guide the look you want, then download the texture pack for your 3D project.',
      cost: aiTextureCreditCosts.image,
      access: 'Sign in to generate',
    },
    {
      id: 'photo',
      number: '04',
      title: 'Extract a texture from a photo.',
      label: 'From Any Image',
      description:
        'Upload a photo and describe which surface to use. The same room photo can provide a brick wall texture or a wooden floor texture. Choose 1K or 2K for each generation and get a complete PBR texture pack.',
      cost: aiTextureCreditCosts.photo,
      access: 'Sign in to generate',
    },
  ],
  steps: [
    {
      title: 'Choose your starting point',
      description:
        'Choose a library texture, write a text prompt, or upload an image.',
    },
    {
      title: 'Preview & make it yours',
      description:
        'Inspect the texture in 2D and 3D, then fine-tune the surface.',
    },
    {
      title: 'Download & keep creating',
      description: 'Choose your software or download the texture images.',
    },
  ],
  maps: [
    {
      name: 'Base Color',
      image: 'brick',
      description: 'The color and pattern of your surface.',
    },
    {
      name: 'Normal',
      image: 'brick-normal',
      description: 'Fine surface detail that catches the light.',
    },
    {
      name: 'Roughness',
      image: 'brick-roughness',
      description: 'Where the surface looks polished or matte.',
    },
    {
      name: 'Height',
      image: 'brick-height',
      description: 'Information about raised and recessed areas.',
    },
  ],
  workflows: [
    {
      name: 'Blender',
      mark: 'B',
      format: 'Blender ZIP',
      description:
        'Download textures for Blender and apply the included maps to your model.',
      steps:
        'Download the ZIP → follow the included import instructions → apply the textures.',
    },
    {
      name: 'Unity',
      mark: 'U',
      format: 'Built-in & URP',
      description:
        'Export textures for Unity using the package that matches your project’s render pipeline.',
      steps:
        'Import the package → choose the included texture setup → assign it to your model.',
    },
    {
      name: 'Unreal Engine',
      mark: 'UE',
      format: 'GLB + textures',
      description:
        'Bring your texture maps into Unreal Engine and connect them for your scene.',
      steps:
        'Import the assets → check the texture connections → adjust for your scene.',
    },
  ],
  faq: [
    {
      question: 'Is this AI texture generator free?',
      answer:
        'The free texture generator uses textures from the library, with unlimited generations, no account, and no daily generation cap. AI texture generation from descriptions, flat images, and photos requires an account and credits. You do not need a paid subscription to use From Selection.',
    },
    {
      question: 'How do I generate a texture from an image?',
      answer: `Use From Flat Image to generate a texture from a front-facing reference image, and add any requirements for the result. Use From Any Image for a scene or photo, and describe which visible surface to use. Text and flat-image generation cost ${aiTextureCredits('image', 1024)} credits at 1K or ${aiTextureCredits('image', 2048)} credits at 2K. Photo extraction costs ${aiTextureCredits('photo', 1024)} credits at 1K or ${aiTextureCredits('photo', 2048)} credits at 2K.`,
    },
    {
      question: 'What should I write in a texture prompt?',
      answer:
        'Name the texture you want, then describe its color, pattern, and surface details. For example: “Ancient dark gray bricks with fine cracks and carved blue runes.” A clear text-to-texture prompt focuses on the surface rather than an entire scene. Description prompts are automatically optimized before generation.',
    },
    {
      question: 'Can I use these textures on my own 3D models?',
      answer:
        'Yes. Generate textures for 3D models, download the texture images or a software-specific export, and apply them in your 3D software. The models on this website help you preview textures before downloading. This is a texture generator, not a 3D model generator: it does not create your model’s shape or automatically unwrap its UVs.',
    },
    {
      question: 'Do I get 2D images or PBR texture maps?',
      answer:
        'You get 2D texture images that work together as PBR texture maps, describing how a surface looks under light. Choose 1K (1024 × 1024) or 2K (2048 × 2048) for AI generation, with PNG maps for base color, normal, roughness, height, and metalness. Library textures can have different source resolutions and available maps, including ambient occlusion. You can download all returned texture images without a software-specific package.',
    },
    {
      question: 'Are the textures seamless and ready to tile?',
      answer:
        'Seamless textures repeat without a visible join at their edges. Check the pattern at different repeat settings in the preview before downloading. Seam quality depends on the library texture or AI-generated result, so inspect your chosen texture in the context of your project.',
    },
    {
      question: 'Can I use the downloads in Blender, Unity, or Unreal Engine?',
      answer:
        'Yes. Choose Blender ZIP, Unity Built-in, Unity URP, Unreal Engine, or Texture images in the download options. Use the option that matches your project, follow the included instructions, and check the result under your own scene lighting.',
    },
    {
      question: 'Which adjustments are included in the download?',
      answer:
        'Color, brightness, saturation, roughness, and surface-detail changes are included in the corresponding images when those maps exist. Pattern scale, rotation, position, and shape-depth settings are recorded in the export configuration rather than baked into the images. Their effect depends on your model and the capabilities of your chosen software, so some setup may still be needed.',
    },
    {
      question: 'Can I make textures for Minecraft or Roblox?',
      answer:
        'You can explore game texture ideas for stylized projects. Minecraft resource packs and Roblox assets have their own size, format, and import requirements. The downloads are texture images and software-specific exports, not a ready-made Minecraft resource pack or a dedicated Roblox integration.',
    },
    {
      question: 'Can I come back to a generated texture later?',
      answer:
        'Completed AI textures are saved to your account. Open My Textures in the dashboard to find an earlier result, preview it, adjust it, or download it again. Each AI generation method also remembers its latest completed result when you sign in. You do not need to submit a new paid generation just to return to a saved texture.',
    },
    {
      question: 'Can I use the textures in a commercial project?',
      answer:
        'Under our current terms, paid plans allow personal and commercial use of generated content, subject to those terms and applicable law. Free-only access is for personal and other non-commercial use unless we expressly state otherwise. Check the Terms of Service before including a texture in a game, client project, or product you sell.',
    },
    {
      question: 'Does the AI texture generator run online or locally?',
      answer:
        'AI Texture Generator runs online in your browser. You do not need to install an application to use the website. AI generation uses a remote service and requires an internet connection; it is not an offline model running on your computer.',
    },
    {
      question: 'How do monthly and yearly plans differ?',
      answer:
        'Monthly plans are billed each month. Yearly plans are billed once a year at the discounted annual price shown on the pricing page. Both include the same tools and monthly credit allowance for your chosen plan. On a yearly plan, credits are added each month, rather than all twelve months at once.',
    },
    {
      question: 'Do unused credits roll over?',
      answer:
        'Yes. Unused subscription credits roll over from month to month instead of resetting at the end of each month. Credits are valid for 365 days from the date they’re added to your account.',
    },
    {
      question: 'How do I cancel my subscription?',
      answer:
        'Sign in, open Billing Settings, and select Manage Subscription to open the billing portal. You can cancel your subscription there to stop future renewals. Cancellation generally leaves your existing benefits available until the end of the current paid billing period. See the Terms of Service for details.',
    },
    {
      question: 'Can I get a refund?',
      answer: `Digital purchases are generally non-refundable, except where required by law. For a refund request or billing issue, contact ${websiteConfig.legal.supportEmail}. We review requests individually and usually respond within three business days. See the Terms of Service for the full refund policy.`,
    },
    {
      question: 'Are credits returned if AI texture generation fails?',
      answer:
        'Yes. When an AI generation is confirmed as failed, the credits used for that request are automatically returned to your balance. A request that is still queued or processing has not yet been marked as failed. Check its status before starting another generation.',
    },
  ],
} as const;
