import { describe, expect, test } from 'bun:test';

import { COUNTDOWN_STEPS, STEPS_PER_SECOND } from '../sand.js';
import { clock, medal, places, raceSeconds } from './race.js';

describe('raceSeconds', () => {
	test('runs from the end of the countdown, and stops at the win', () => {
		expect(raceSeconds({ steps: COUNTDOWN_STEPS + 2 * STEPS_PER_SECOND, wait: 0 })).toBe(2);
		expect(raceSeconds({ steps: 99_999, won: true, wonAt: COUNTDOWN_STEPS + 30 * STEPS_PER_SECOND })).toBe(30);
	});

	test('has nothing to show while counting down, for a lost round, or a win from before wins were timed', () => {
		expect(raceSeconds({ steps: 10, wait: 170 })).toBeNull();
		expect(raceSeconds({ steps: 9000, spoiled: true })).toBeNull();
		expect(raceSeconds({ steps: 9000, won: true })).toBeNull();
	});
});

test('places go to the fastest wins, a tie sharing one, and a board still going has none', () => {
	const placed = places(new Map([['slow', 40], ['fast', 12.5], ['also-fast', 12.5], ['going', null], ['next', 20]]));

	expect(Object.fromEntries(placed)).toEqual({ slow: 4, fast: 1, 'also-fast': 1, next: 3 });
});

test('a place reads as a medal, and a time as seconds or minutes', () => {
	expect([1, 2, 3, 4].map(medal)).toEqual(['🥇', '🥈', '🥉', '#4']);
	expect(clock(4.65)).toBe('4.65s');
	expect(clock(65.2)).toBe('1:05.20');
});
