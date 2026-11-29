import { Button, Component, Link, styled } from '@vanilla-bean/components';
import { createGame, deleteGame, getGames, onMessage } from '@vanilla-bean/web-game-framework/client';
import { View } from '@vanilla-bean/web-game-framework/ui';

import { goIn } from './goIn.js';

const Boxes = styled(
	Component,
	({ space }) => `
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
		gap: ${space.lg};
		padding: ${space.lg};
	`,
);

const Box = styled(
	Button,
	({ colors, radius, space }) => `
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: ${space.sm};
		aspect-ratio: 1;
		border-radius: ${radius.lg};
		font-size: 2.6rem;
		background: ${colors.alpha(colors.yellow, 0.25)};
	`,
);

const NewBox = styled(
	Box,
	({ colors }) => `
		background: ${colors.alpha(colors.green, 0.35)};
		font-size: 4rem;
	`,
);

const Tile = styled(
	Component,
	() => `
		position: relative;
		display: grid;
	`,
);

const Trash = styled(
	Button,
	({ space }) => `
		position: absolute;
		top: ${space.sm};
		right: ${space.sm};
		font-size: 1.6rem;
		padding: ${space.xs} ${space.sm};
	`,
);

// Picking boxes to watch: a picked one is ringed and ticked
const Picked = styled(
	Component,
	({ colors, space }) => `
		position: absolute;
		top: ${space.sm};
		left: ${space.sm};
		font-size: 1.6rem;
		pointer-events: none;
	`,
);

const WatchThese = styled(
	Link,
	({ space }) => `
		font-size: 1.6rem;
		padding: ${space.xs} ${space.md};
	`,
);

const People = styled(
	Component,
	() => `
		font-size: 1.4rem;
	`,
);

const boxIcons = ['⏳', '🏖️', '🪣', '🌈', '🏜️', '⭐'];

// The lobby: a big plus for a new sand box, and a big tile for each one already going. A tap goes straight in. 📺 picks
// boxes to watch instead, any number of them side by side on the TV, for a race.
export default class Lobby extends View {
	constructor(options, ...children) {
		super({ ...options, toolbar: { heading: '⏳ Sand' } }, ...children);

		this.picking = null;
	}

	_bar() {
		const picked = this.picking ? [...this.picking] : [];

		this._toolbar.options.right = [
			this.picking &&
				new WatchThese({
					textContent: `📺 ${picked.length}`,
					variant: 'button',
					href: `#/watch/${picked.join(',')}`,
					style: picked.length ? {} : { opacity: 0.4, pointerEvents: 'none' },
				}),
			new Button({
				textContent: this.picking ? '✖️' : '📺',
				onPointerPress: () => {
					this.picking = this.picking ? null : new Set();
					this._draw();
				},
			}),
		].filter(Boolean);
	}

	build() {
		super.build();
		this._draw();
		this.addCleanup(
			'socket',
			onMessage(({ update }) => ['newGame', 'removedGame', 'addPlayer', 'removePlayer'].includes(update) && this._draw()),
		);
	}

	async _draw() {
		const games = await getGames({ invalidateAfter: 0 });

		this._body.empty();
		// A box thrown away meanwhile is no longer picked
		if (this.picking) this.picking = new Set((games.body ?? []).map(({ id }) => id).filter(id => this.picking.has(id)));
		this._bar();

		const boxes = new Boxes({ appendTo: this._body });

		if (!this.picking) new NewBox({
			appendTo: boxes,
			textContent: '➕',
			onPointerPress: async () => {
				const name = boxIcons[Math.floor(Math.random() * boxIcons.length)];
				const { body: game } = await createGame({ body: { name } });

				goIn(game.id);
			},
		});

		for (const { id, name, players } of games.body ?? []) {
			const tile = new Tile({ appendTo: boxes });

			const box = new Box({
				appendTo: tile,
				append: [new Component({ textContent: name }), new People({ textContent: `👤 ${players.length}` })],
				onPointerPress: () => {
					if (!this.picking) return goIn(id);

					if (this.picking.has(id)) this.picking.delete(id);
					else this.picking.add(id);
					this._draw();
				},
			});

			if (this.picking?.has(id)) {
				box.elem.style.outline = '4px solid currentColor';
				new Picked({ appendTo: tile, textContent: '✅' });
			}
			// Picking boxes to watch throws none away
			if (this.picking) continue;

			// One tap asks (the bin turns to a check), a second tap within a few seconds throws the game away
			let sure;
			const trash = new Trash({
				appendTo: tile,
				textContent: '🗑️',
				onPointerPress: async event => {
					event.stopPropagation();

					if (!sure) {
						trash.elem.textContent = '✅';
						sure = setTimeout(() => {
							sure = undefined;
							trash.elem.textContent = '🗑️';
						}, 3000);

						return;
					}

					clearTimeout(sure);
					await deleteGame(id);
					this._draw();
				},
			});
		}
	}
}
