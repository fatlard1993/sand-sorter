import { COUNTDOWN_STEPS, STEPS_PER_SECOND } from '../sand.js';

// A race's clock is the sand's: seconds since the countdown ended, stopped at the win. Null while counting down, for a
// round lost, and for a round won before wins were timed.
export const raceSeconds = ({ steps, wonAt, wait, won, spoiled }) => {
	if (won) return Number.isFinite(wonAt) ? Math.max(0, wonAt - COUNTDOWN_STEPS) / STEPS_PER_SECOND : null;
	if (spoiled || wait > 0 || !Number.isFinite(steps)) return null;

	return Math.max(0, steps - COUNTDOWN_STEPS) / STEPS_PER_SECOND;
};

// The boards that won, by id, each with its place: first is the fastest, and a tie shares a place
export const places = times => {
	const won = [...times].filter(([, seconds]) => Number.isFinite(seconds));

	return new Map(won.map(([id, seconds]) => [id, 1 + won.filter(([, other]) => other < seconds).length]));
};

export const medal = place => ['🥇', '🥈', '🥉'][place - 1] ?? `#${place}`;

// To the hundredth, since a race can be that close: 9.44s, then 1:05.20 past a minute
export const clock = seconds => {
	const minutes = Math.floor(seconds / 60);
	const rest = (seconds - minutes * 60).toFixed(2);

	return minutes ? `${minutes}:${rest.padStart(5, '0')}` : `${rest}s`;
};
