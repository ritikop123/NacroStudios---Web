/**
 * Tells the navbar in the browser that someone is logged in, and as what, so pages don't need the database for it.
 * It proves nothing: anyone can set it. Only getUser() in session.ts decides what somebody may see.
 */
export const MEMBER_COOKIE = 'member';

/** 'customer' or 'admin' once logged in. In the browser only. */
export const readMember = () => document.cookie.match(new RegExp(`(?:^|; )${MEMBER_COOKIE}=(\\w+)`))?.[1];
