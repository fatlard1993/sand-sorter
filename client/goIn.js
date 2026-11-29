import { joinAndPlay, lastName } from '@vanilla-bean/web-game-framework/client';

const names = ['🐢', '🦊', '🐸', '🐙', '🦄', '🐝', '🐧', '🦖'];

// Into a game with no form to fill: the same player as last time (this browser's seat in it), or a new one named by
// the animal it had last, or one at random
export const goIn = gameId => {
	const saved = lastName();
	const name = names.includes(saved) ? saved : names[Math.floor(Math.random() * names.length)];

	return joinAndPlay(gameId, { name });
};
