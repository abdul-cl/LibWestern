import { describe, expect, it, test } from 'vitest';
import { createPlaceHistory, historyAction, PLACE_STATE_KEY } from '@/lib/mobile/history';

type State = Record<string, unknown>;

/** A browser tab's history. A traversal lands when the test says so, as real ones land in their own time. */
class Tab {
  entries: State[] = [{ router: 'own state' }];
  at = 0;
  /** Traversals under way, oldest first. */
  trips: number[] = [];
  left = false;
  onPop = () => {};

  get state(): State {
    return this.entries[this.at];
  }
  pushState(state: State): void {
    this.entries = [...this.entries.slice(0, this.at + 1), state];
    this.at += 1;
  }
  replaceState(state: State): void {
    this.entries[this.at] = state;
  }
  back(): void {
    this.trips.push(-1);
  }
  forward(): void {
    this.trips.push(1);
  }
  /** Lands the oldest traversal; `quiet`: its event is still to come. */
  land(quiet = false): void {
    const to = this.at + (this.trips.shift() ?? 0);
    if (to < 0) this.left = true;
    if (to < 0 || to >= this.entries.length) return;
    this.at = to;
    if (!quiet) this.onPop();
  }
  landAll(): void {
    while (this.trips.length > 0) this.land();
  }
  /** The place each entry names ("-": none), the current one in brackets. */
  get shape(): string {
    return this.entries.map((e, i) => (i === this.at ? `[${e[PLACE_STATE_KEY] ?? '-'}]` : `${e[PLACE_STATE_KEY] ?? '-'}`)).join(' ');
  }
}

/** The page: what it shows, and its history kept in step the way the hook does it. */
function visit(tab = new Tab(), start = { phone: true }) {
  let phone = start.phone;
  let shown: string | null = null;
  const asked: string[] = [];
  const show = (id: string | null) => {
    if (id === shown) return;
    shown = id;
    places.follow(shown, phone);
  };
  const places = createPlaceHistory(tab as unknown as History, {
    open: id => {
      asked.push(`open ${id}`);
      show(id);
    },
    close: () => {
      asked.push('close');
      show(null);
    },
  });
  tab.onPop = places.moved;
  places.follow(null, phone);
  return {
    tab,
    show,
    /** What Back and Forward made the page do. */
    asked,
    get shown() {
      return shown;
    },
    turn(to: 'phone' | 'desktop') {
      phone = to === 'phone';
      places.follow(shown, phone);
    },
  };
}

describe('historyAction', () => {
  test.each([
    ['a place opens on a phone', null, 'a', true, 'push'],
    ['another takes its place', 'a', 'b', true, 'replace'],
    ['it closes', 'a', null, true, 'back'],
    ['nothing is open and the entry is not ours', null, null, true, 'none'],
    ['the entry already names the place', 'a', 'a', true, 'none'],
    ['desktop never adds an entry', null, 'a', false, 'none'],
    ['or renames one', 'a', 'b', false, 'none'],
    ['but closing there leaves the one a phone made', 'a', null, false, 'back'],
  ] as const)('%s', (_name, top, open, phone, action) => expect(historyAction(top, open, phone)).toBe(action));
});

describe('Back on a phone', () => {
  it('closes an open place, and only then leaves the site', () => {
    const page = visit();
    page.show('weldon');
    expect(page.tab.shape).toBe('- [weldon]');
    page.tab.back();
    page.tab.land();
    expect(page.shown).toBeNull();
    expect(page.tab.left).toBe(false);
    page.tab.back();
    page.tab.land();
    expect(page.tab.left).toBe(true);
  });

  it('closes the last of several places chosen in a row', () => {
    const page = visit();
    for (const id of ['weldon', 'taylor', 'law']) page.show(id);
    expect(page.tab.shape).toBe('- [law]');
    page.tab.back();
    page.tab.land();
    expect(page.shown).toBeNull();
    expect(page.tab.shape).toBe('[-] law');
  });

  it('keeps what the router stores in the entries', () => {
    const page = visit();
    page.show('weldon');
    expect(page.tab.state).toEqual({ router: 'own state', [PLACE_STATE_KEY]: 'weldon' });
  });

  it('goes back once when the page closes the place itself, however often it is closed', () => {
    const page = visit();
    page.show('weldon');
    page.show(null);
    page.show(null);
    expect(page.shown).toBeNull();
    expect(page.tab.trips).toEqual([-1]);
    page.tab.landAll();
    expect(page.tab.shape).toBe('[-] weldon');
    expect(page.asked).toEqual([]);
  });
});

describe('while a Back of ours is on its way', () => {
  it('a place chosen meanwhile stays open however late it lands, with an entry of its own', () => {
    const page = visit();
    page.show('weldon');
    page.show(null);
    page.show('taylor');
    expect(page.shown).toBe('taylor');
    page.tab.land();
    expect(page.shown).toBe('taylor');
    expect(page.asked).toEqual([]);
    expect(page.tab.shape).toBe('- [taylor]');
    page.tab.back();
    page.tab.land();
    expect(page.shown).toBeNull();
    expect(page.tab.left).toBe(false);
  });

  it('so does the same place chosen again', () => {
    const page = visit();
    page.show('weldon');
    page.show(null);
    page.show('weldon');
    page.tab.landAll();
    expect(page.shown).toBe('weldon');
    expect(page.tab.shape).toBe('- [weldon]');
  });

  it('opening and closing again in that time goes back no further', () => {
    const page = visit();
    page.show('weldon');
    page.show(null);
    page.show('taylor');
    page.show(null);
    expect(page.tab.trips).toEqual([-1]);
    page.tab.landAll();
    expect(page.tab.shape).toBe('[-] weldon');
    expect(page.tab.left).toBe(false);
  });

  it('an event that comes long after the landing changes nothing', () => {
    // WebKit holds popstate until the page has loaded.
    const page = visit();
    page.show('weldon');
    page.show(null);
    page.tab.land(true);
    page.show('taylor');
    expect(page.tab.shape).toBe('- [taylor]');
    page.show(null);
    page.tab.onPop();
    expect(page.tab.trips).toEqual([-1]);
    page.tab.landAll();
    expect(page.tab.shape).toBe('[-] taylor');
    expect(page.tab.left).toBe(false);
  });
});

describe('Forward', () => {
  it('opens the place again', () => {
    const page = visit();
    page.show('weldon');
    page.tab.back();
    page.tab.land();
    page.tab.forward();
    page.tab.land();
    expect(page.shown).toBe('weldon');
    expect(page.asked).toEqual(['close', 'open weldon']);
    expect(page.tab.shape).toBe('- [weldon]');
  });

  it('to a place that is already open does nothing', () => {
    const page = visit();
    page.show('weldon');
    page.tab.back();
    page.tab.land();
    page.turn('desktop');
    page.show('weldon');
    page.tab.forward();
    page.tab.land();
    expect(page.asked).toEqual(['close']);
    expect(page.shown).toBe('weldon');
  });
});

describe('coming back to a page that had a place open', () => {
  it('does not open it again, or leave it in the entry', () => {
    const tab = new Tab();
    tab.entries = [{ router: 0 }, { router: 1, [PLACE_STATE_KEY]: 'weldon' }];
    tab.at = 1;
    const page = visit(tab);
    expect(page.shown).toBeNull();
    expect(tab.trips).toEqual([]);
    expect(tab.state).toEqual({ router: 1 });
  });
});

describe('crossing between the layouts', () => {
  it('gives a place pinned on desktop an entry on the phone, and keeps it on the way back', () => {
    const page = visit(new Tab(), { phone: false });
    page.show('weldon');
    expect(page.tab.shape).toBe('[-]');
    page.turn('phone');
    expect(page.tab.shape).toBe('- [weldon]');
    page.turn('desktop');
    page.turn('phone');
    expect(page.tab.shape).toBe('- [weldon]');
  });

  it('renames the entry when another place was pinned on desktop in between', () => {
    const page = visit();
    page.show('weldon');
    page.turn('desktop');
    page.show('taylor');
    expect(page.tab.shape).toBe('- [weldon]');
    page.turn('phone');
    expect(page.tab.shape).toBe('- [taylor]');
  });

  it('Back on desktop still closes a place a phone gave an entry', () => {
    const page = visit();
    page.show('weldon');
    page.turn('desktop');
    page.tab.back();
    page.tab.land();
    expect(page.shown).toBeNull();
    expect(page.tab.left).toBe(false);
  });
});

test('whatever is pressed, in whatever order, the history ends up matching the page', () => {
  // A small seeded generator, so a failure can be repeated.
  let seed = 20261224;
  const pick = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * n);
  };
  for (let run = 0; run < 3000; run++) {
    const page = visit();
    const { tab } = page;
    const said: string[] = [];
    /** Landings whose event has yet to come. */
    let owed = 0;
    const land = () => {
      const quiet = tab.trips.length === 1 && pick(3) === 0;
      if (quiet) owed += 1;
      tab.land(quiet);
    };
    // The reader's own press lands before they can do anything else, unless one of ours is ahead of it. Two presses are
    // left out: Back behind ours, which rightly leaves the site; and either while an event is still owed, when nothing
    // tells the entry they come back to from one never left (the worst of it is a Back that does nothing, once).
    const press = (go: () => void) => {
      if (owed > 0) return;
      go();
      if (tab.trips.length === 1) land();
    };
    const steps: Record<string, () => void> = {
      weldon: () => page.show('weldon'),
      taylor: () => page.show('taylor'),
      law: () => page.show('law'),
      close: () => page.show(null),
      land,
      event: () => {
        if (owed > 0) tab.onPop();
        owed = Math.max(0, owed - 1);
      },
      turn: () => page.turn(pick(2) === 0 ? 'phone' : 'desktop'),
      back: () => {
        if (tab.trips.length === 0 && tab.at > 0) press(() => tab.back());
      },
      forward: () => press(() => tab.forward()),
    };
    const names = Object.keys(steps);
    for (let step = 0; step < 30; step++) {
      const name = names[pick(names.length)];
      steps[name]();
      said.push(`${name}: shows ${page.shown}, ${tab.shape}`);
    }
    tab.landAll();
    tab.onPop();
    page.turn('phone');
    tab.landAll();
    const why = said.join('\n');
    expect(tab.left, why).toBe(false);
    expect(tab.state[PLACE_STATE_KEY] ?? null, why).toBe(page.shown);
    // One Back closes the place: the entry under it is not another place's.
    if (page.shown !== null) expect(tab.entries[tab.at - 1][PLACE_STATE_KEY], why).toBeUndefined();
  }
});
