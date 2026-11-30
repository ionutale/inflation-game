import { advance } from '../game/advance';
import { MAX_CATCHUP_TICKS } from '../game/balance';
import { COUNTRIES } from '../game/content/countries';
import { statsFor } from '../game/content/stats';
import { CAPTURE_COST, canCapture } from '../game/capture';
import { canEvolve } from '../game/evolutions';
import { canUseAbility } from '../game/abilities';
import { objectives } from '../game/objectives';
import { canPush, incomePerDay } from '../game/money';
import { buildOpenness, buildTradeLinks, type TradeLinks } from '../game/trade';
import type { AbilityName, CaptureLevel, Command, CountryId, WorldState } from '../game/types';
import { createWorld, worldFromContent } from '../game/world';
import { loadGeometry } from '../render/geometry';
import { clearWorld, loadWorld, saveWorld } from '../persistence';
import { startWorld, type OriginId } from '../game/origins';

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
	/** False until the player has chosen an origin and a country. */
	started = $state(false);
	hasSave = $state(false);

	private seed: number;
	private accumulator = 0;
	private links: TradeLinks = {};
	private openness: Record<string, number> = {};
	// Reactive: the treasury display subtracts queued spend, so a press must redraw it.
	private queue = $state<Command[]>([]);

	constructor(seed = 1) {
		this.seed = seed;
		this.world = seedWorld(seed);
	}

	/** Loads geometry and rebuilds the world with real trade links. */
	async load(): Promise<void> {
		const geometry = await loadGeometry();
		this.links = buildTradeLinks(geometry);
		this.openness = buildOpenness(geometry);
		this.hasSave = loadWorld() !== null;
		this.ready = true;
	}

	/** Begins a run the player chose. Nothing ticks until this happens. */
	begin(origin: OriginId, country: CountryId): void {
		this.world = startWorld({
			seed: this.seed,
			links: this.links,
			openness: this.openness,
			origin,
			country
		});
		this.started = true;
		this.queue = [];
		this.accumulator = 0;
		saveWorld(this.world);
	}

	/** Resumes the saved run, if there is one. */
	/** Saves written before the currency have no openness map. */
	private ensureOpenness(): void {
		if (
			Object.keys(this.world.openness ?? {}).length === 0 &&
			Object.keys(this.openness).length > 0
		) {
			this.world.openness = this.openness;
		}
	}

	resume(): boolean {
		const saved = loadWorld();
		if (!saved) return false;
		this.world = saved;
		this.ensureOpenness();
		this.started = true;
		this.queue = [];
		this.accumulator = 0;
		return true;
	}

	setSpeed(speed: 0 | 1 | 2 | 4): void {
		this.speed = speed;
		// A pause is not a backlog: nothing should accumulate while stopped.
		if (speed === 0) {
			this.accumulator = 0;
			if (this.started) {
				saveWorld($state.snapshot(this.world) as WorldState);
				this.hasSave = true;
			}
		}
	}

	/** Pays out an objective once, in insight. */
	claimObjective(id: string): boolean {
		const world = $state.snapshot(this.world) as WorldState;
		if (world.claimed.includes(id)) return false;
		const objective = objectives(world).find((o) => o.id === id);
		if (!objective?.done) return false;
		this.world = {
			...world,
			insight: world.insight + objective.reward,
			claimed: [...world.claimed, id]
		};
		return true;
	}

	/** Billions the treasury gains each day at the current state. */
	get incomePerDay(): number {
		return incomePerDay($state.snapshot(this.world) as WorldState);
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
	/** Returns false when the action was refused, so the UI can say why. */
	push(country: CountryId, amount: number): boolean {
		const probe: WorldState = { ...this.world, money: this.availableMoney };
		if (!canPush(probe, country, amount)) return false;
		this.queue.push({ day: this.world.day, kind: 'push', country, amount });
		return true;
	}

	/** Queues a capture. Illegal or unaffordable captures are dropped, not charged. */
	capture(country: CountryId, level: CaptureLevel): boolean {
		const probe: WorldState = { ...this.world, money: this.availableMoney };
		if (!canCapture(probe, country, level)) return false;
		this.queue.push({ day: this.world.day, kind: 'capture', country, level });
		return true;
	}

	/** Queues an evolution. Insight is charged by `advance`. */
	evolve(id: string): boolean {
		if (!canEvolve(this.world, id)) return false;
		this.queue.push({ day: this.world.day, kind: 'evolve', node: id });
		return true;
	}

	/** Queues an ability, which costs credibility rather than money. */
	ability(name: AbilityName, country: CountryId): boolean {
		if (!canUseAbility(this.world, name, country)) return false;
		this.queue.push({ day: this.world.day, kind: 'ability', ability: name, country });
		return true;
	}

	/** Consumes real elapsed time. Public so the rule is testable without rAF. */
	advanceBy(elapsedMs: number): void {
		if (this.speed === 0 || !this.started) return;
		this.ensureOpenness();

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
		const before = this.world.day;
		this.world = advance(snapshot, days, this.queue, this.links);
		this.queue = this.queue.filter((command) => command.day >= this.world.day);

		// Autosave on a coarse day boundary, and always when the run ends.
		if (Math.floor(this.world.day / 30) !== Math.floor(before / 30) || this.world.outcome) {
			saveWorld($state.snapshot(this.world) as WorldState);
			this.hasSave = true;
		}
	}

	/** A new world, same links, next seed. */
	restart(): void {
		this.seed += 1;
		this.world = worldFromContent({
			seed: this.seed,
			links: this.links,
			openness: this.openness
		});
		this.accumulator = 0;
		this.queue = [];
		this.started = false;
		clearWorld();
		this.hasSave = false;
	}

	stop(): void {
		this.accumulator = 0;
		this.queue = [];
	}
}
