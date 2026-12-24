// The words on the login and register pages, and what the character beside the form says.
import type { Strength } from '@/lib/password';

export type Page = 'login' | 'register';

export const pages = {
  login: {
    title: 'Log in',
    text: 'See what you bought, manage your licences and update your server’s IP and port.',
    button: 'Log in',
    busy: 'Logging in…',
    hello: 'Welcome back! Your chest is right where you left it.',
    other: { ask: 'New to NacroStudios?', label: 'Create an account', href: '/register' },
  },
  register: {
    title: 'Create your account',
    text: 'One login for everything you buy from NacroStudios.',
    button: 'Create account',
    busy: 'Creating your account…',
    hello: 'Hey! Let’s get you an account.',
    other: { ask: 'Already have an account?', label: 'Log in', href: '/login' },
  },
} as const;

/** What the character says about the box being filled in. */
export const says = {
  name: 'Username goes here. What should I call you?',
  named: (name: string) => `Nice to meet you, ${name}!`,
  email: 'Email goes in this one.',
  emailed: 'Yep, that looks like an email.',
  newPassword: 'Now a password. Make it a hard one!',
  password: 'Password goes here. I’m not looking!',
  shown: 'Careful, anyone behind you can read that.',
  busy: 'Give me a second, I’m checking the list…',
};

export const strengthSays: Record<Strength, string> = {
  short: 'Hmm, too short. A baby zombie could guess that.',
  common: 'That’s an easy password! Only a villager would keep that one.',
  numbers: 'Only numbers? A creeper could crack that.',
  personal: 'Your own name in it? That’s the first thing they’ll try!',
  easy: 'Too easy. Come on, surprise me!',
  okay: 'Not bad. A few more characters would make it tougher.',
  good: 'Nice password! I wouldn’t guess that.',
  great: 'Yeah, that’s a great password! Solid as bedrock.',
};

/** Problems found when the button is pressed: `note` shows under the box, `says` is spoken. */
export const problems = {
  noName: { note: 'Enter a username.', says: 'Wait, you forgot your username!' },
  badName: { note: 'Use 3 to 12 letters, numbers, dots, dashes or underscores.', says: 'I can’t write that name down. Try 3 to 12 letters and numbers.' },
  takenName: { note: 'This username is taken. Choose another one.', says: 'Somebody already goes by that name. Got another one?' },
  noEmail: { note: 'Enter your email address.', says: 'Hold on, the email box is empty!' },
  badEmail: { note: 'Enter a full email address, like name@example.com.', says: 'That email doesn’t look right. It should be like name@example.com.' },
  takenEmail: { note: 'There is already an account with this email address. Log in instead.', says: 'Wait, I know that email! You already have an account.' },
  noPassword: { note: 'Enter your password.', says: 'You can’t get in without a password!' },
  noNewPassword: { note: 'Choose a password.', says: 'No password? Anyone could open your chest!' },
  shortPassword: { note: 'Use at least 8 characters.', says: 'That password is too short. I need at least 8 characters.' },
  longPassword: { note: 'Use at most 200 characters.', says: 'Whoa, that password is longer than my chest is deep!' },
  wrongLogin: { note: 'This email address and password don’t match an account.', says: 'Hmm, that email and password don’t fit together.' },
  tooMany: { note: 'Too many tries. Wait a while, then try again.', says: 'Slow down! Too many tries. Take a break and come back later.' },
  wrongPassword: { note: 'This is not your current password.', says: 'Hmm, that’s not your password.' },
  noCurrent: { note: 'Enter your current password.', says: 'I need your current password first.' },
  samePassword: { note: 'This is the password you already have. Choose a new one.', says: 'That’s the one you already have!' },
  sameEmail: { note: 'This is already your email address.', says: 'That’s already your email!' },
  usedEmail: { note: 'Another account already uses this email address.', says: 'Somebody else uses that email.' },
  closed: { note: 'This account is closed.', says: 'This account has been closed.' },
  failed: { note: 'Something went wrong on our side. Try again in a moment.', says: 'Oops, that one’s on us. Try again in a moment.' },
};
export type ProblemName = keyof typeof problems;
export type Problem = (typeof problems)[ProblemName];

/** The page behind the login. */
export const area = {
  title: 'Client area',
  text: 'Everything you buy from NacroStudios shows up here.',
  waiting: 'Not paid yet',
  open: 'Open order',
  bought: 'Your purchases',
  empty: 'You haven’t bought anything yet.',
  shop: 'View products',
  licences: {
    title: 'Your licences',
    empty: 'Your plugin licences will appear here once you buy one.',
    key: 'Licence key',
    keyNote: 'Paste this into the plugin’s config.yml as your licence key.',
    download: 'Download',
    noDownload: 'The download will appear here.',
    servers: 'Your servers',
    serversNote: (limit: number) =>
      `Add the public IP and port of each Minecraft server this licence runs on. You can use up to ${limit} ${limit === 1 ? 'server' : 'servers'}. Changes take effect when you restart that server.`,
    label: 'Name (optional)',
    ip: 'Server IP',
    port: 'Port',
    add: 'Add server',
    adding: 'Adding…',
    save: 'Save',
    saving: 'Saving…',
    remove: 'Remove',
    removing: 'Removing…',
    full: 'This licence already has all its servers. Remove one to add another.',
    lastSeen: 'Last checked in',
    never: 'Not yet',
    status: { active: 'Active', suspended: 'Suspended', revoked: 'Revoked' },
    suspendedNote: 'This licence is paused. Contact us if you think this is a mistake.',
    revokedNote: 'This licence has been revoked.',
  },
};

/** What can go wrong when a customer edits a server on a licence. */
export const serverProblems = {
  badIp: 'Enter a valid server IP address, like 203.0.113.5 or an IPv6 address.',
  badPort: 'Enter a port between 1 and 65535.',
  longLabel: 'Keep the name under 40 characters.',
  full: 'This licence already has all its servers. Remove one to add another.',
  duplicate: 'This server is already on the licence.',
  gone: 'This licence or server is no longer here. Reload the page.',
  notYours: 'This licence is not on your account.',
  locked: 'This licence is paused or revoked, so its servers can’t be changed.',
  failed: 'Something went wrong on our side. Try again in a moment.',
};
export type ServerProblem = keyof typeof serverProblems;

export const profile = {
  title: 'Your profile',
  hello: (name: string) => `Hi, ${name}`,
  text: 'This is your NacroStudios account.',
  details: 'Your details',
  name: 'Username',
  email: 'Email address',
  since: 'Member since',
  logout: 'Log out',
  security: 'Email and password',
};

export const change = {
  current: 'Current password',
  busy: 'Saving…',
  email: { title: 'Change email address', fresh: 'New email address', button: 'Save email address', done: 'Your email address is changed. Use the new one to log in.' },
  password: { title: 'Change password', fresh: 'New password', button: 'Save password', done: 'Your password is changed.', others: 'This logs you out on your other devices.' },
};
