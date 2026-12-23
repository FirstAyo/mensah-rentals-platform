import type { PublishedPublicPageResponse } from '@mensah-rentals/types';
import type { PublicHomepageResponse } from '@mensah-rentals/validation';

import { apiRequest } from './api';

export async function getHomepage() {
  return (await apiRequest<PublicHomepageResponse>('/public/homepage')).body;
}

export async function getPublicPage(key: 'ABOUT' | 'CONTACT') {
  return (await apiRequest<PublishedPublicPageResponse>(`/public/pages/${key}`))
    .body;
}
