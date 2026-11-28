'use client';

import type { MaterialMapPreview } from '@/lib/textures/source-material-maps';
import { useEffect, useState } from 'react';

export function TextureMapThumbnails({
  image,
  maps,
  selected,
  onSelect,
}: {
  image?: Blob;
  maps: MaterialMapPreview[];
  selected: string;
  onSelect: (channel: string) => void;
}) {
  const [imageUrl, setImageUrl] = useState<string>();

  useEffect(() => {
    if (!image) {
      setImageUrl(undefined);
      return;
    }
    const url = URL.createObjectURL(image);
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  return (
    <fieldset className="map-strip" aria-label="Texture maps">
      {maps.map((map, index) => (
        <button
          type="button"
          key={map.id}
          aria-pressed={selected === map.id}
          onClick={() => onSelect(map.id)}
        >
          <span
            aria-hidden="true"
            className="map-thumbnail"
            style={
              imageUrl
                ? {
                    backgroundImage: `url(${imageUrl})`,
                    backgroundSize: `${maps.length * 100}% 100%`,
                    backgroundPosition: `${maps.length > 1 ? (index / (maps.length - 1)) * 100 : 0}% center`,
                  }
                : undefined
            }
          />
          <span>{map.label}</span>
        </button>
      ))}
    </fieldset>
  );
}
