// All the words on the home page live here, so they can be edited without touching layout.
import type { StaticImageData } from 'next/image';
import configs from '../../public/pictures/configs.webp';
import characters from '../../public/pictures/characters.webp';
import commandBlock from '../../public/pictures/command-block.webp';
import desk from '../../public/pictures/desk.webp';
import menuPanel from '../../public/pictures/menu-panel.webp';
import servers from '../../public/pictures/servers.webp';
import steve from '../../public/pictures/steve.webp';
import workConfigs from '../../public/work/sample-configs.webp';
import workMenus from '../../public/work/sample-menus.webp';
import workOptimizations from '../../public/work/sample-optimizations.webp';
import workPlugins from '../../public/work/sample-plugins.webp';
import workSetups from '../../public/work/sample-setups.webp';

export const nav = [
  { label: 'Products', href: '/#server-setups' },
  { label: 'Our work', href: '/#our-work' },
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'Questions', href: '/#questions' },
];

export type IslandId = 'setups' | 'plugins' | 'menus' | 'configs' | 'optimizations';
/** Where the camera rests for a chapter. Angles are in radians; `height` is the block it looks at,
 *  and `shift` moves the island right by a share of the window (0.2 if left out). */
export type Shot = { island: IslandId; turn: number; tilt: number; distance: number; height: number; shift?: number };
export type Chapter = {
  id: string; title: string; text: string; points?: string[]; shot: Shot;
  /** Shown when the browser can't draw the 3D island. */
  picture?: StaticImageData;
  /** Shown in place of a 3D island. `floating` hovers beside the main picture; `panel` tilts a flat one. */
  cutout?: { image: StaticImageData; alt: string; floating?: StaticImageData; panel?: boolean };
};

export const chapters: Chapter[] = [
  {
    id: 'intro', title: 'We build Minecraft servers people remember',
    text: 'Server setups, plugins, menus, custom configs and optimizations from NacroStudios. Scroll to watch them come together.',
    cutout: { image: characters, alt: 'Alex, Steve, a wolf and a creeper walking forward' },
    shot: { island: 'configs', turn: 0.1, tilt: 0.3, distance: 170, height: 38 },
  },
  {
    id: 'server-setups', title: 'Server setups',
    text: 'A whole Minecraft server, already configured. Upload the files, start it up and make it your own.',
    points: ['Spawn, plugins and settings in one package', 'Yours to change once it’s running'],
    cutout: { image: desk, alt: 'A blocky builder at a desk, pointing at a monitor that shows four views of a Minecraft server' },
    shot: { island: 'configs', turn: 0.1, tilt: 0.3, distance: 170, height: 38 },
  },
  {
    id: 'plugins', title: 'Plugins',
    text: 'Add new features to the server you already run.',
    points: ['Each plugin has its own licence', 'The licence is tied to your server’s IP and port'],
    cutout: { image: steve, alt: 'Steve reading a scroll of code beside a glowing command block', floating: commandBlock },
    shot: { island: 'configs', turn: 0.1, tilt: 0.3, distance: 170, height: 38 },
  },
  {
    id: 'menus', title: 'Menus',
    text: 'In-game menus that are clear and quick to use, so players find your shop, warps and kits without typing commands.',
    cutout: { image: menuPanel, alt: 'A server menu with buttons for the main world, store, quests, recipes, travel, rewards, friends, ender chest and pets', panel: true },
    shot: { island: 'configs', turn: 0.1, tilt: 0.3, distance: 170, height: 38 },
  },
  {
    id: 'custom-configs', title: 'Custom configs',
    text: 'Keep the plugins you already use. We write their settings around the way your server plays.',
    picture: configs, shot: { island: 'configs', turn: -0.45, tilt: 0.34, distance: 122, height: 38 },
  },
  {
    id: 'optimizations', title: 'Optimizations',
    text: 'We look for what is slowing your server down and tune it, so it runs smoother when players are online.',
    cutout: { image: servers, alt: 'A monitor showing server TPS climbing to 20, a stack of servers, a diamond sword and a grass block' },
    shot: { island: 'configs', turn: 0.1, tilt: 0.3, distance: 170, height: 38 },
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
