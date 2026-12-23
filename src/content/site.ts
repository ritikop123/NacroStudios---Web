// All the words on the home page live here, so they can be edited without touching layout.
import type { StaticImageData } from 'next/image';
import custom from '../../public/pictures/custom.webp';
import intro from '../../public/pictures/intro.webp';
import maps from '../../public/pictures/maps.webp';
import plugins from '../../public/pictures/plugins.webp';
import setups from '../../public/pictures/setups.webp';
import workCore from '../../public/work/sample-core.webp';
import workKeep from '../../public/work/sample-keep.webp';
import workTower from '../../public/work/sample-tower.webp';
import workTown from '../../public/work/sample-town.webp';

export const nav = [
  { label: 'Products', href: '/#server-setups' },
  { label: 'Our work', href: '/#our-work' },
  { label: 'Client area', href: '/#client-area' },
  { label: 'Questions', href: '/#questions' },
];

export type IslandId = 'setups' | 'plugins' | 'maps' | 'custom';
/** Where the camera rests for a chapter. Angles are in radians; `height` is the block it looks at. */
export type Shot = { island: IslandId; turn: number; tilt: number; distance: number; height: number };
export type Chapter = { id: string; title: string; text: string; points?: string[]; picture: StaticImageData; shot: Shot };

export const chapters: Chapter[] = [
  {
    id: 'intro', title: 'We build Minecraft servers people remember',
    text: 'Server setups, plugins and maps from NacroStudios. Scroll to watch them come together.',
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
    picture: plugins, shot: { island: 'plugins', turn: 0.75, tilt: 0.28, distance: 122, height: 40 },
  },
  {
    id: 'maps', title: 'Maps and builds',
    text: 'Spawns, lobbies and worlds that give players something to look at the moment they join.',
    picture: maps, shot: { island: 'maps', turn: 0.3, tilt: 0.36, distance: 118, height: 32 },
  },
  {
    id: 'custom-work', title: 'Custom work',
    text: 'Need something that isn’t on the shelf? Tell us what your server needs and we’ll build it with you.',
    picture: custom, shot: { island: 'custom', turn: -0.55, tilt: 0.22, distance: 124, height: 42 },
  },
];

/**
 * The "Our work" gallery. Put real screenshots in public/work, import them here,
 * and remove `sample` so the "Sample picture" label goes away.
 */
export type Work = { title: string; text: string; picture: StaticImageData; sample?: boolean };
export const work: Work[] = [
  { title: 'Spawn town', text: 'Server setup', picture: workTown, sample: true },
  { title: 'Machine core', text: 'Plugin', picture: workCore, sample: true },
  { title: 'Mountain keep', text: 'Map', picture: workKeep, sample: true },
  { title: 'Tower site', text: 'Custom build', picture: workTower, sample: true },
];

export const steps = [
  { title: 'Create your account', text: 'One login for everything you buy from NacroStudios.' },
  { title: 'Pick your products', text: 'Each purchase is added to your client area with its own licence.' },
  { title: 'Add your server', text: 'Enter the IP and port the licence should run on, then start your server.' },
];

export const questions = [
  { q: 'Where do I find what I bought?', a: 'In your client area. Log in and every setup, plugin and map on your account is listed there, next to its licence.' },
  { q: 'What does a licence do?', a: 'It links a product to your server. The licence holds your server’s IP and port, so the product knows where it is allowed to run.' },
  { q: 'What if I move to a new host?', a: 'Open the licence in your client area, replace the old IP and port with the new ones, and save.' },
  { q: 'Can I run more than one server?', a: 'Yes. Each licence keeps its own server address, so you can manage several servers from the same account.' },
];

// Example data for the client area preview. The addresses are reserved for documentation.
export const sampleLicences = [
  { id: 'survival', product: 'Survival setup', type: 'Server setup', key: 'NS-7K2M-Q4XD-91PA', ip: '203.0.113.24', port: '25565' },
  { id: 'economy', product: 'Economy plugin', type: 'Plugin', key: 'NS-3HTB-W8RE-52LC', ip: '203.0.113.24', port: '25565' },
  { id: 'lobby', product: 'Lobby map', type: 'Map', key: 'NS-9VFN-J6SG-07YU', ip: '', port: '' },
];
