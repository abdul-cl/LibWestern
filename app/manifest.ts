import type { MetadataRoute } from 'next';
import { THEME } from '@/lib/map/theme';

/** Each icon is a full square with the mark inside the area every mask keeps, so one file serves both purposes. */
const icons = ([192, 512] as const).flatMap(size =>
  (['any', 'maskable'] as const).map(purpose => ({
    src: `/icon-${size}.png`,
    sizes: `${size}x${size}`,
    type: 'image/png',
    purpose,
  })),
);

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'LibWestern',
    short_name: 'LibWestern',
    start_url: '/',
    display: 'browser',
    background_color: THEME.bg,
    theme_color: THEME.bg,
    icons,
  };
}
