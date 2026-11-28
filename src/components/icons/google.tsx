import Image from 'next/image';

export function GoogleIcon({ className }: { className?: string }) {
  return (
    <Image
      src="/google-g.png"
      alt=""
      width={16}
      height={16}
      className={className}
      style={{ objectFit: 'contain' }}
      unoptimized
    />
  );
}
