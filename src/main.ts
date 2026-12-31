import '@fontsource-variable/atkinson-hyperlegible-next/index.css';
import '@fontsource-variable/atkinson-hyperlegible-mono/index.css';
import './app.css';

import { mount } from 'svelte';

import App from './App.svelte';
import { measureSigns } from './lib/captext';

const target = document.getElementById('app');
if (!target) throw new Error('#app not found');

const pen = document.createElement('canvas').getContext('2d');
if (pen) measureSigns(getComputedStyle(document.documentElement).getPropertyValue('--font-sans'), pen);

export default mount(App, { target });
