import { Component, Link, styled, theme } from '@vanilla-bean/components';
import { getGame } from '@vanilla-bean/web-game-framework/client';
import { View } from '@vanilla-bean/web-game-framework/ui';
import { connectSocket } from '@vanilla-bean/components/utils';

import { STEPS_PER_SECOND, unpack } from '../sand.js';
import { SCALE, boardPainter, cupCounts, penHue } from './drawBoard.js';
import { clock, medal, places, raceSeconds } from './race.js';

const Boards = styled(
	Component,
	({ space }) => `
		display: grid;
		gap: ${space.md};
		padding: ${space.md};
		height: 100%;
		box-sizing: border-box;
		align-content: center;
	`,
);

const Tile = styled(
	Component,
	({ space }) => `
		display: flex;
		flex-direction: column;
		gap: ${space.xs};
		min-height: 0;
		min-width: 0;
	`,
);

const Line = styled(
	Component,
	({ space }) => `
		display: flex;
		align-items: center;
		gap: ${space.sm};
		font-size: 1.4em;
		white-space: nowrap;
		overflow: hidden;
	`,
);

const Friend = styled(
	Component,
	({ space }) => `
		border-bottom: 4px solid;
		padding: 0 ${space.xs};
	`,
);

const Push = styled(Component, () => 'margin-left: auto;');

const Place = styled(Component, () => 'font-size: 1.6em;');

const Box = styled(
	Component,
	({ colors, radius }) => `
		display: block;
		width: 100%;
		height: auto;
		border-radius: ${radius.lg};
		border: 2px solid ${colors.border};
	`,
);

// Room taken by a board's two lines of words, above and below its sand box
const WORDS_PX = 90;
// A board's clock runs on between the server's frames (none come while the sand is still), but not for long past
// the last one, so a board whose server went quiet doesn't count on
const CLOCK_RUNS_ON_MS = 10_000;

// Watching sand boxes on the TV: one, or any number side by side for a race. Each board draws its game as it goes, with
// who's playing, its jars and its clock, and the boards that win take their places, fastest first. Nothing here plays:
// it's the TV the room watches while phones draw.
export default class Watch extends View {
	static schema = { gameId: {} };

	constructor(options, ...children) {
		super(
			{ ...options, toolbar: { heading: '📺', left: [new Link({ textContent: '🏠', href: '#/hub', variant: 'button' })] } },
			...children,
		);
	}

	build() {
		super.build();
		this._init();
	}

	async _init() {
		const ids = [...new Set(decodeURIComponent(this.options.gameId ?? '').split(',').filter(Boolean))];
		const grid = new Boards({ appendTo: this._body });
		const boards = new Map();

		const board = (id, game) => {
			const tile = new Tile({ appendTo: grid });
			const top = new Line({ appendTo: tile });
			const box = new Box({ tag: 'canvas', appendTo: tile });
			const bottom = new Line({ appendTo: tile });
			const canvas = box.elem;

			canvas.width = game.size.width * SCALE;
			canvas.height = game.size.height * SCALE;

			return {
				id,
				tile,
				top,
				bottom,
				size: game.size,
				name: game.name,
				state: game.state,
				players: game.players,
				heard: performance.now(),
				drawBoard: boardPainter(canvas.getContext('2d')),
				dirty: true,
			};
		};

		const games = await Promise.all(ids.map(id => getGame(id, { invalidateAfter: 0 }).catch(() => ({}))));

		if (!this.elem.isConnected) return;

		games.forEach(({ body, response }, at) => {
			if (response?.status === 200) boards.set(ids[at], board(ids[at], body));
		});

		if (!boards.size) {
			new Line({ appendTo: grid, textContent: '🤷 Nothing to watch here' });

			return;
		}

		// As many columns as makes the boards biggest in the room there is
		const fit = () => {
			const { width, height } = [...boards.values()][0].size;
			const count = boards.size;
			const room = { width: grid.elem.clientWidth - 32, height: grid.elem.clientHeight - 32 };
			let best = { columns: 1, scale: 0 };

			for (let columns = 1; columns <= count; columns++) {
				const rows = Math.ceil(count / columns);
				const scale = Math.min(room.width / columns / width, (room.height / rows - WORDS_PX) / height);

				if (scale > best.scale) best = { columns, scale };
			}

			grid.elem.style.gridTemplateColumns = `repeat(${best.columns}, ${Math.max(0, Math.floor(best.scale * width))}px)`;
			grid.elem.style.justifyContent = 'center';
		};
		const sizer = new ResizeObserver(() => requestAnimationFrame(fit));

		sizer.observe(grid.elem);
		this.addCleanup('sizer', () => sizer.disconnect());

		const running = ({ state }) => !state.won && !state.spoiled && !(state.wait > 0);
		const secondsOf = entry => {
			const { state, heard } = entry;
			const since = running(entry) ? Math.min(performance.now() - heard, CLOCK_RUNS_ON_MS) : 0;

			return raceSeconds({ ...state, steps: (state.steps ?? 0) + (since / 1000) * STEPS_PER_SECOND });
		};

		const words = entry => {
			const { state, players, top, bottom } = entry;

			top.empty();
			new Component({ appendTo: top, textContent: entry.name });
			for (const player of players)
				new Friend({
					appendTo: top,
					textContent: player.name,
					style: { borderColor: theme.colors[penHue(players, player.id)].toHexString() },
				});
			new Push({ appendTo: top, textContent: `🏁 ${state.level + 1}` });

			bottom.empty();
			new Component({
				appendTo: bottom,
				textContent: state.won ? '🎉' : state.spoiled ? '❌' : cupCounts(state.cups),
			});
			entry.clock = new Push({ appendTo: bottom });
			entry.place = new Place({ appendTo: bottom });
		};

		const showTimes = () => {
			const times = new Map([...boards.values()].map(entry => [entry.id, entry.state.won ? secondsOf(entry) : null]));
			// Places only mean something with more than one board racing
			const placed = boards.size > 1 ? places(times) : new Map();

			for (const entry of boards.values()) {
				const seconds = secondsOf(entry);
				const shown = seconds === null ? '' : `⏱ ${clock(seconds)}`;
				const place = placed.has(entry.id) ? medal(placed.get(entry.id)) : '';

				if (entry.clock.elem.textContent !== shown) entry.clock.elem.textContent = shown;
				if (entry.place.elem.textContent !== place) entry.place.elem.textContent = place;
			}
		};

		for (const entry of boards.values()) words(entry);
		showTimes();

		// The page's own socket, which never says which game it's on, so the server sends it every game's news; the
		// framework's would be tied to one game once the page had played one
		const socket = connectSocket('/ws');

		this.addCleanup('socket', () => socket.close());
		socket.onMessage(message => {
			const entry = boards.get(message.gameId);

			if (message.update === 'removedGame' && entry) {
				entry.tile.elem.remove();
				boards.delete(message.gameId);
				fit();

				return;
			}
			if (!entry) return;

			if (message.update === 'state') {
				entry.state = { ...message.state, grains: message.sand ? unpack(message.sand) : (message.state.grains ?? entry.state.grains) };
				entry.players = message.players ?? entry.players;
				words(entry);
			} else if (message.update === 'sand') {
				const { sand, cups, spouts, sliders, lavas, rocks, waters, tally, lines, won, spoiled, wait, caught, painted, dissolved, burned, still, steps, wonAt } = message;
				const { state } = entry;
				const changed = won !== state.won || spoiled !== state.spoiled || cupCounts(cups) !== cupCounts(state.cups);

				entry.state = { ...state, grains: unpack(sand), cups, spouts: spouts ?? state.spouts, sliders: sliders ?? state.sliders, lavas: lavas ?? state.lavas, rocks: rocks ?? state.rocks, waters: waters ?? state.waters, tally, lines: lines ?? state.lines, won, spoiled, wait, caught, painted, dissolved, burned, still, steps, wonAt };
				if (changed) words(entry);
			} else return;

			entry.heard = performance.now();
			entry.dirty = true;
		});

		// Every board drawn when its game moves, and the rest now and then, so stars twinkle and wind blows on each
		let pump;
		let drawnAt = 0;
		const draw = now => {
			pump = requestAnimationFrame(draw);

			const lively = now - drawnAt > 66;

			if (lively) drawnAt = now;
			for (const entry of boards.values()) {
				if (!entry.dirty && !lively) continue;
				entry.dirty = false;
				entry.drawBoard(entry.state, null, entry.players, null);
			}
			if (lively) showTimes();
		};

		pump = requestAnimationFrame(draw);
		this.addCleanup('frame', () => cancelAnimationFrame(pump));
	}
}
