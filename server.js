import { mkdirSync } from 'fs';

import { serveStatic } from '@vanilla-bean/components/app';
import { Server, basicGameRoutes } from '@vanilla-bean/web-game-framework';

import Game from './Game.js';

const routes = basicGameRoutes();

// The games' routes (list, create, join, exit, delete), then the built page and the files it loads
const router = server => async request => (await routes(request, server)) ?? serveStatic(request);

// The save file's folder has to exist before the database opens it
mkdirSync('./data', { recursive: true });

// 'auto' port: PORT if set, else the one this game had last, else 3000, else any free one, so two games can run side
// by side
new Server({
	port: 'auto',
	Game,
	database: './data/games.json',
	router,
});
