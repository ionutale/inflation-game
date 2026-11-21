import { advance } from '../game/advance';
import { MAX_CATCHUP_TICKS } from '../game/balance';
import { COUNTRIES } from '../game/content/countries';
import { statsFor } from '../game/content/stats';
import { CAPTURE_COST, canCapture } from '../game/capture';
import { canEvolve } from '../game/evolutions';
import { canPush } from '../game/money';
import { buildTradeLinks, type TradeLinks } from '../game/trade';
import type { AbilityName, CaptureLevel, Command, CountryId, WorldState } from '../game/types';
import { createWorld, worldFromContent } from '../game/world';
import { loadGeometry } from '../render/geometry';

/** One simulated day per real second at 1×. */
export const DAY_MS = 1000;

function seedWorld(seed: number): WorldState {
	return createWorld({
		seed,
		countries: COUNTRIES,
		links: {},
		stats: (name) => {
			const row = COUNTRIES.find((c) => c.name === name);
			return statsFor(name, row?.tier ?? 3, seed);
		}
	});
}

/**
 * Owns the one `WorldState` and decides when days pass. Speed is presentation
 * only: it changes how many ticks a frame consumes, never what a tick does.
 */
export class GameStore {
	world = $state<WorldState>(seedWorld(1));
	speed = $state<0 | 1 | 2 | 4>(1);
	ready = $state(false);

	private seed: number;
	private accumulator = 0;
	private links: TradeLinks = {};
	private queue: Command[] = [];

	constructor(seed = 1) {
		this.seed = seed;
		this.world = seedWorld(seed);
	}

	/** Loads geometry and rebuilds the world with real trade links. */
	async start(): Promise<void> {
		const geometry = await loadGeometry();
		this.links = buildTradeLinks(geometry);
		this.world = worldFromContent({ seed: this.seed, links: this.links });
		this.ready = true;
	}

	setSpeed(speed: 0 | 1 | 2 | 4): void {
		this.speed = speed;
		// A pause is not a backlog: nothing should accumulate while stopped.
		if (speed === 0) this.accumulator = 0;
	}

	/**
	 * What the player can actually spend right now, with pushes already queued
	 * in this pause subtracted.
	 */
	get availableMoney(): number {
		const queued = this.queue.reduce(
			(sum, c) => sum + (c.kind === 'push' ? c.amount : c.kind === 'capture' ? CAPTURE_COST[c.level].money : 0),
			0
		);
		return this.world.money - queued;
	}

	/**
	 * Queues a push for the next tick. The treasury is charged by `advance` when
	 * the command is processed, so affordability here has to account for pushes
	 * already queued in this same pause.
	 */
	push(country: CountryId, amount: number): void {
		const probe: WorldState = { ...this.world, money: this.availableMoney };
		if (!canPush(probe, country, amount)) return;
		this.queue.push({ day: this.world.day, kind: 'push', country, amount });
	}

	/** Queues a capture. Illegal or unaffordable captures are dropped, not charged. */
	capture(country: CountryId, level: CaptureLevel): void {
		const probe: WorldState = { ...this.world, money: this.availableMoney };
		if (!canCapture(probe, country, level)) return;
		this.queue.push({ day: this.world.day, kind: 'capture', country, level });
	}

	/** Queues an evolution. Insight is charged by `advance`. */
	evolve(id: string): void {
		if (!canEvolve(this.world, id)) return;
		this.queue.push({ day: this.world.day, kind: 'evolve', node: id });
	}

	/** Queues an ability, which costs credibility rather than money. */
	ability(name: AbilityName, country: CountryId): void {
		this.queue.push({ day: this.world.day, kind: 'ability', ability: name, country });
	}

	/** Consumes real elapsed time. Public so the rule is testable without rAF. */
	advanceBy(elapsedMs: number): void {
		if (this.speed === 0) return;

		this.accumulator += elapsedMs * this.speed;
		const due = Math.floor(this.accumulator / DAY_MS);
		if (due <= 0) return;

		const days = Math.min(due, MAX_CATCHUP_TICKS);
		// When the cap is hit, throw the backlog away: the world should be a few
		// days behind after a backgrounded tab, never minutes ahead.
		this.accumulator = days < due ? 0 : this.accumulator - days * DAY_MS;

		// `advance` deep-clones its input, and Svelte's state proxy is not
		// structured-cloneable, so it gets a plain snapshot.
		const snapshot = $state.snapshot(this.world) as WorldState;
		this.world = advance(snapshot, days, this.queue, this.links);
		this.queue = this.queue.filter((command) => command.day >= this.world.day);
	}

	/** A new world, same links, next seed. */
	restart(): void {
		this.seed += 1;
		this.world = worldFromContent({ seed: this.seed, links: this.links });
		this.accumulator = 0;
		this.queue = [];
	}

	stop(): void {
		this.accumulator = 0;
		this.queue = [];
	}
}
