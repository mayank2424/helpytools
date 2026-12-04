/**
 * Image slots for each platform, taken only from the platform's own help or developer pages.
 * Each entry carries its source URL and the date it was checked. When a page gives only a ratio or a
 * minimum, `note` says so and says which pixel size HelpyTools picked. Slots with no official size at all are
 * listed in NOT_LISTED instead of guessed.
 */

export const CHECKED = '2026-12-04';

export interface Slot {
  id: string;
  platform: string;
  slot: string;
  w: number;
  h: number;
  /** Shown as a circle on the platform (preview mask only, the export stays square). */
  circle?: boolean;
  /** Upload limit stated by the platform, in bytes. JPG exports step quality down to fit. */
  maxBytes?: number;
  /** Area kept visible on every device, centred (YouTube banner). */
  safe?: { w: number; h: number };
  source: string;
  checked: string;
  note?: string;
}

const MB = 1024 * 1024;
const IG_HELP = 'https://help.instagram.com/1631821640426723';
const IG_API = 'https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media';
const X_PROFILE = 'https://help.x.com/en/managing-your-account/how-to-customize-your-profile';
const X_MEDIA = 'https://docs.x.com/x-api/media/quickstart/best-practices';
const LI_COMPANY = 'https://www.linkedin.com/help/linkedin/answer/a563309';
const FB_PAGE = 'https://www.facebook.com/help/125379114252045';
const YT_CHANNEL = 'https://support.google.com/youtube/answer/10456525';
const YT_THUMB = 'https://support.google.com/youtube/answer/72431';
const PIN_SPECS = 'https://help.pinterest.com/en/business/article/pinterest-product-specs';
const BSKY_PROFILE = 'https://github.com/bluesky-social/atproto/blob/main/packages/api/lexicons/app/bsky/actor/profile.json';
const TIKTOK_PHOTO = 'https://support.tiktok.com/en/getting-started/setting-up-your-profile/adding-a-profile-photo-or-video';

const s = (x: Omit<Slot, 'checked'>): Slot => ({ ...x, checked: CHECKED });

export const SLOTS: Slot[] = [
  s({ id: 'instagram-feed-square', platform: 'Instagram', slot: 'Feed post, square', w: 1080, h: 1080, source: IG_HELP, note: 'Instagram asks for photos at least 1080 px wide, with a ratio between 1.91:1 and 4:5.' }),
  s({ id: 'instagram-feed-portrait', platform: 'Instagram', slot: 'Feed post, portrait 4:5', w: 1080, h: 1350, source: IG_API, note: '1080 px wide at 4:5, the tallest feed ratio in Instagram’s publishing docs.' }),
  s({ id: 'instagram-feed-landscape', platform: 'Instagram', slot: 'Feed post, landscape 1.91:1', w: 1080, h: 566, source: IG_API, note: '1080 px wide at 1.91:1, the widest feed ratio in Instagram’s publishing docs.' }),
  s({ id: 'instagram-story', platform: 'Instagram', slot: 'Story or reel, 9:16', w: 1080, h: 1920, source: IG_API, note: 'Instagram recommends 9:16 for stories and reels; HelpyTools uses the 1080 px feed width.' }),

  s({ id: 'x-profile', platform: 'X', slot: 'Profile photo', w: 400, h: 400, circle: true, maxBytes: 2 * MB, source: X_PROFILE }),
  s({ id: 'x-header', platform: 'X', slot: 'Header', w: 1500, h: 500, source: X_PROFILE }),
  s({ id: 'x-post', platform: 'X', slot: 'Post image, 16:9', w: 1600, h: 900, maxBytes: 5 * MB, source: X_MEDIA, note: 'X recommends 16:9 or 1:1 and allows images up to 5 MB. The 1600 px width is HelpyTools’s choice.' }),

  s({ id: 'linkedin-profile', platform: 'LinkedIn', slot: 'Profile photo', w: 400, h: 400, circle: true, maxBytes: 8 * MB, source: 'https://www.linkedin.com/help/linkedin/answer/a549049', note: 'LinkedIn accepts 400 × 400 up to 7680 × 4320 px.' }),
  s({ id: 'linkedin-background', platform: 'LinkedIn', slot: 'Profile background', w: 1584, h: 396, maxBytes: 8 * MB, source: 'https://www.linkedin.com/help/linkedin/answer/a568217' }),
  s({ id: 'linkedin-company-logo', platform: 'LinkedIn', slot: 'Company page logo', w: 400, h: 400, source: LI_COMPANY }),
  s({ id: 'linkedin-company-cover', platform: 'LinkedIn', slot: 'Company page cover', w: 1512, h: 256, source: LI_COMPANY }),
  s({ id: 'linkedin-post', platform: 'LinkedIn', slot: 'Company page post image', w: 1200, h: 627, maxBytes: 3 * MB, source: LI_COMPANY }),

  s({ id: 'facebook-page-profile', platform: 'Facebook', slot: 'Page profile picture', w: 320, h: 320, circle: true, source: FB_PAGE }),
  s({ id: 'facebook-page-cover', platform: 'Facebook', slot: 'Page cover', w: 851, h: 315, source: FB_PAGE, note: 'Facebook says covers load fastest as an sRGB JPG under 100 KB.' }),
  s({ id: 'facebook-link', platform: 'Facebook', slot: 'Link share image', w: 1200, h: 630, maxBytes: 8 * MB, source: 'https://developers.facebook.com/docs/sharing/webmasters/images/' }),

  s({ id: 'youtube-banner', platform: 'YouTube', slot: 'Channel banner', w: 2560, h: 1440, maxBytes: 6 * MB, safe: { w: 1235, h: 338 }, source: YT_CHANNEL, note: 'Keep text and logos inside the centre 1235 × 338 px safe area.' }),
  s({ id: 'youtube-thumbnail', platform: 'YouTube', slot: 'Video thumbnail', w: 3840, h: 2160, maxBytes: 50 * MB, source: YT_THUMB, note: 'YouTube suggests 3840 × 2160 at 16:9, at least 640 px wide, JPG or PNG.' }),

  s({ id: 'tiktok-profile', platform: 'TikTok', slot: 'Profile photo', w: 720, h: 720, circle: true, source: TIKTOK_PHOTO, note: 'TikTok states only a minimum of 20 × 20 px. The 720 px size is HelpyTools’s choice.' }),

  s({ id: 'pinterest-pin', platform: 'Pinterest', slot: 'Standard pin, 2:3', w: 1000, h: 1500, maxBytes: 20 * MB, source: PIN_SPECS }),
  s({ id: 'pinterest-cover', platform: 'Pinterest', slot: 'Profile cover, 16:9', w: 1600, h: 900, source: 'https://help.pinterest.com/en/business/article/personalize-your-profile', note: 'Pinterest asks for at least 800 × 450 px at 16:9. The 1600 px width is HelpyTools’s choice.' }),

  s({ id: 'bluesky-avatar', platform: 'Bluesky', slot: 'Avatar', w: 1000, h: 1000, circle: true, maxBytes: 1_000_000, source: BSKY_PROFILE, note: 'Bluesky accepts PNG or JPEG avatars up to 1,000,000 bytes and states no pixel size. The 1000 px size is HelpyTools’s choice.' }),
];

/** Slots people look for that have no official size, with the reason. */
export const NOT_LISTED: { item: string; why: string }[] = [
  { item: 'Instagram profile photo', why: 'Instagram’s help pages state no size.' },
  { item: 'Threads profile photo and post images', why: 'Threads states only a 320 px minimum width and a 10:1 ratio limit for posts.' },
  { item: 'Bluesky banner', why: 'Bluesky states a 1,000,000 byte limit but no size or ratio.' },
  { item: 'TikTok video and cover', why: 'No TikTok help page states 1080 × 1920.' },
  { item: 'Facebook personal profile picture', why: 'Facebook states a size only for Page profile pictures.' },
  { item: 'YouTube profile picture', why: 'YouTube states only that it renders at 98 × 98 px.' },
];

export const PLATFORMS = Array.from(new Set(SLOTS.map((x) => x.platform)));
