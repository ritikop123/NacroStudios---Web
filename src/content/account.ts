// The words on the login and register pages.
export type Page = 'login' | 'register';

export const pages = {
  login: {
    title: 'Log in',
    text: 'See what you bought, manage your licences and update your server’s IP and port.',
    button: 'Log in',
    tag: 'Welcome back',
    other: { ask: 'New to NacroStudios?', label: 'Create an account', href: '/register' },
  },
  register: {
    title: 'Create your account',
    text: 'One login for everything you buy from NacroStudios.',
    button: 'Create account',
    tag: 'Your name here',
    other: { ask: 'Already have an account?', label: 'Log in', href: '/login' },
  },
} as const;

export const notOpen = 'Everything is filled in correctly, but accounts aren’t open yet. Nothing was sent or saved.';
