// All the words on the home page live here, so they can be edited without touching layout.
import type { StaticImageData } from 'next/image';
import custom from '../../public/art/custom.webp';
import maps from '../../public/art/maps.webp';
import plugins from '../../public/art/plugins.webp';
import setups from '../../public/art/setups.webp';

export const nav = [
  { label: 'Products', href: '/#products' },
  { label: 'Client area', href: '/#client-area' },
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'Questions', href: '/#questions' },
];

export type Product = { id: string; name: string; text: string; image: StaticImageData; alt: string };

export const products: Product[] = [
  {
    id: 'server-setups', name: 'Server setups', image: setups,
    text: 'A whole Minecraft server, already configured. Upload the files, start it up and make it your own.',
    alt: 'A block-built server room with four racks, a desk and a studio member',
  },
  {
    id: 'plugins', name: 'Plugins', image: plugins,
    text: 'Add new features to the server you already run. Each plugin has its own licence, tied to your server.',
    alt: 'Three glowing plugin cartridges sliding into a block-built machine',
  },
  {
    id: 'maps', name: 'Maps and builds', image: maps,
    text: 'Spawns, lobbies and worlds that give players something to look at the moment they join.',
    alt: 'A miniature landscape with a mountain and a small hall on a workbench',
  },
  {
    id: 'custom-work', name: 'Custom work', image: custom,
    text: 'Need something that isn’t on the shelf? Tell us what your server needs and we’ll build it with you.',
    alt: 'Two builders on scaffolding finishing a stone tower',
  },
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
