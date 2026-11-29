import { Page, Router } from '@vanilla-bean/components';

import '@vanilla-bean/web-game-framework/client/socket';
import '@vanilla-bean/components/app/reloadOnBuild';

import Enter from './Enter.js';
import Lobby from './Lobby.js';
import Play from './Play.js';
import Watch from './Watch.js';

// No forms: the lobby makes a game or picks one with a tap, and a shared link goes straight in
const views = {
	'/hub': Lobby,
	'/join/:gameId': Enter,
	'/play/:gameId': Play,
	// One sand box on the TV, or several side by side for a race: #/watch/abc,def
	'/watch/:gameId': Watch,
};

new Page({ appendTo: document.body, append: new Router({ views, defaultPath: '/hub' }) });
