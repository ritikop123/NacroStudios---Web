/** The video's id from any kind of YouTube link. */
export const videoId = (link = '') => /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/.exec(link)?.[1];
