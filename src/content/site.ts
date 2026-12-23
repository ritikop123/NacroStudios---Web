// All the words on the home page live here, so they can be edited without touching layout.
import type { StaticImageData } from 'next/image';
import configs from '../../public/pictures/configs.webp';
import intro from '../../public/pictures/intro.webp';
import menus from '../../public/pictures/menus.webp';
import optimizations from '../../public/pictures/optimizations.webp';
import plugins from '../../public/pictures/plugins.webp';
import setups from '../../public/pictures/setups.webp';
import folia from '../../public/software/folia.svg';
import paper from '../../public/software/paper.svg';
import purpur from '../../public/software/purpur.svg';
import workConfigs from '../../public/work/sample-configs.webp';
import workMenus from '../../public/work/sample-menus.webp';
import workOptimizations from '../../public/work/sample-optimizations.webp';
import workPlugins from '../../public/work/sample-plugins.webp';
import workSetups from '../../public/work/sample-setups.webp';

export const nav = [
  { label: 'Products', href: '/#server-setups' },
  { label: 'Our work', href: '/#our-work' },
  { label: 'Client area', href: '/#client-area' },
  { label: 'Questions', href: '/#questions' },
];

export type IslandId = 'setups' | 'plugins' | 'menus' | 'configs' | 'optimizations';
/** Where the camera rests for a chapter. Angles are in radians; `height` is the block it looks at,
 *  and `shift` moves the island right by a share of the window (0.2 if left out). */
export type Shot = { island: IslandId; turn: number; tilt: number; distance: number; height: number; shift?: number };
/** Server software shown beside a chapter. The logos belong to their projects and must stay unchanged. */
export type Software = { name: string; href: string; logo: StaticImageData };
export type Chapter = {
  id: string; title: string; text: string; points?: string[]; software?: Software[]; picture: StaticImageData; shot: Shot;
};

export const chapters: Chapter[] = [
  {
    id: 'intro', title: 'We build Minecraft servers people remember',
    text: 'Server setups, plugins, menus, custom configs and optimizations from NacroStudios. Scroll to watch them come together.',
    picture: intro, shot: { island: 'setups', turn: -0.5, tilt: 0.26, distance: 128, height: 33 },
  },
  {
    id: 'server-setups', title: 'Server setups',
    text: 'A whole Minecraft server, already configured. Upload the files, start it up and make it your own.',
    points: ['Spawn, plugins and settings in one package', 'Yours to change once it’s running'],
    picture: setups, shot: { island: 'setups', turn: 0.42, tilt: 0.2, distance: 96, height: 37 },
  },
  {
    id: 'plugins', title: 'Plugins',
    text: 'Add new features to the server you already run.',
    points: ['Each plugin has its own licence', 'The licence is tied to your server’s IP and port'],
    software: [
      { name: 'Paper', href: 'https://papermc.io/software/paper', logo: paper },
      { name: 'Purpur', href: 'https://purpurmc.org', logo: purpur },
      { name: 'Folia', href: 'https://papermc.io/software/folia', logo: folia },
    ],
    picture: plugins, shot: { island: 'plugins', turn: 0.75, tilt: 0.28, distance: 132, height: 40, shift: 0.13 },
  },
  {
    id: 'menus', title: 'Menus',
    text: 'In-game menus that are clear and quick to use, so players find your shop, warps and kits without typing commands.',
    picture: menus, shot: { island: 'menus', turn: 0.38, tilt: 0.16, distance: 122, height: 41 },
  },
  {
    id: 'custom-configs', title: 'Custom configs',
    text: 'Keep the plugins you already use. We write their settings around the way your server plays.',
    picture: configs, shot: { island: 'configs', turn: -0.45, tilt: 0.34, distance: 122, height: 38 },
  },
  {
    id: 'optimizations', title: 'Optimizations',
    text: 'We look for what is slowing your server down and tune it, so it runs smoother when players are online.',
    picture: optimizations, shot: { island: 'optimizations', turn: 0.4, tilt: 0.24, distance: 122, height: 39 },
  },
];

/**
 * The "Our work" gallery. Put real screenshots in public/work, import them here,
 * and remove `sample` so the "Sample picture" label goes away.
 */
export type Work = { title: string; text: string; picture: StaticImageData; sample?: boolean };
export const work: Work[] = [
  { title: 'Spawn town', text: 'Server setup', picture: workSetups, sample: true },
  { title: 'Machine core', text: 'Plugin', picture: workPlugins, sample: true },
  { title: 'Chest shop', text: 'Menu', picture: workMenus, sample: true },
  { title: 'Control desk', text: 'Custom config', picture: workConfigs, sample: true },
  { title: 'Full speed', text: 'Optimization', picture: workOptimizations, sample: true },
];

export const steps = [
  { title: 'Create your account', text: 'One login for everything you buy from NacroStudios.' },
  { title: 'Pick your products', text: 'Each purchase is added to your client area with its own licence.' },
  { title: 'Add your server', text: 'Enter the IP and port the licence should run on, then start your server.' },
];

export const questions = [
  { q: 'Where do I find what I bought?', a: 'In your client area. Log in and everything on your account is listed there, next to its licence.' },
  { q: 'What does a licence do?', a: 'It links a product to your server. The licence holds your server’s IP and port, so the product knows where it is allowed to run.' },
  { q: 'What if I move to a new host?', a: 'Open the licence in your client area, replace the old IP and port with the new ones, and save.' },
  { q: 'Can I run more than one server?', a: 'Yes. Each licence keeps its own server address, so you can manage several servers from the same account.' },
];

// Example data for the client area preview. The addresses are reserved for documentation.
export const sampleLicences = [
  { id: 'survival', product: 'Survival setup', type: 'Server setup', key: 'NS-7K2M-Q4XD-91PA', ip: '203.0.113.24', port: '25565' },
  { id: 'economy', product: 'Economy plugin', type: 'Plugin', key: 'NS-3HTB-W8RE-52LC', ip: '203.0.113.24', port: '25565' },
  { id: 'shop', product: 'Shop menu', type: 'Menu', key: 'NS-9VFN-J6SG-07YU', ip: '', port: '' },
];
