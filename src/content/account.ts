// The words on the login and register pages, and what the character beside the form says.
import type { Strength } from '@/lib/password';

export type Page = 'login' | 'register';

export const pages = {
  login: {
    title: 'Log in',
    text: 'See what you bought, manage your licences and update your server’s IP and port.',
    button: 'Log in',
    hello: 'Welcome back! Your chest is right where you left it.',
    other: { ask: 'New to NacroStudios?', label: 'Create an account', href: '/register' },
  },
  register: {
    title: 'Create your account',
    text: 'One login for everything you buy from NacroStudios.',
    button: 'Create account',
    hello: 'Hey! Let’s get you an account.',
    other: { ask: 'Already have an account?', label: 'Log in', href: '/login' },
  },
} as const;

export const notOpen = 'Everything is filled in correctly, but accounts aren’t open yet. Nothing was sent or saved.';

/** What the character says about the box being filled in. */
export const says = {
  name: 'Username goes here. What should I call you?',
  named: (name: string) => `Nice to meet you, ${name}!`,
  email: 'Email goes in this one.',
  emailed: 'Yep, that looks like an email.',
  newPassword: 'Now a password. Make it a hard one!',
  password: 'Password goes here. I’m not looking!',
  shown: 'Careful, anyone behind you can read that.',
  done: 'All correct! But accounts aren’t open yet, so I didn’t save anything.',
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
  noEmail: { note: 'Enter your email address.', says: 'Hold on, the email box is empty!' },
  badEmail: { note: 'Enter a full email address, like name@example.com.', says: 'That email doesn’t look right. It should be like name@example.com.' },
  noPassword: { note: 'Enter your password.', says: 'You can’t get in without a password!' },
  noNewPassword: { note: 'Choose a password.', says: 'No password? Anyone could open your chest!' },
  shortPassword: { note: 'Use at least 8 characters.', says: 'That password is too short. I need at least 8 characters.' },
};
export type Problem = (typeof problems)[keyof typeof problems];
