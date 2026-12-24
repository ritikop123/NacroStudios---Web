import Image from 'next/image';
import type { Photo as Source } from '@/content/blocks';

/** A product picture. Uploaded ones were already shrunk by the admin's browser, so they are served as they are. */
export function Photo({ image, ...rest }: { image: Source; alt: string; sizes: string; priority?: boolean }) {
  // eslint-disable-next-line jsx-a11y/alt-text -- alt is required above and is in rest
  return <Image src={image.src} width={image.width} height={image.height} unoptimized={image.src.startsWith('/media/')} {...rest} />;
}
