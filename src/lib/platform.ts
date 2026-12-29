/** Which desktop this runs on. Only for wording and shortcuts, never for logic. */
const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;

export type Os = 'windows' | 'macos' | 'linux';
export const os: Os = /Windows/.test(ua) ? 'windows' : /Mac/.test(ua) ? 'macos' : 'linux';
