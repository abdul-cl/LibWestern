import { describe, expect, test } from 'vitest';
import { type FocusTrail, leavePopup, notePin, takeFocus } from '@/components/popup/usePopupFocus';

/** The few parts of the DOM the focus rules use. `keyboard`: the last input came from it, so focus is drawn. */
class Page {
  activeElement: El | null;
  keyboard = true;
  readonly body = new El(this, null);
  constructor() {
    this.activeElement = this.body;
  }
}

class El {
  hidden = false;
  constructor(
    readonly ownerDocument: Page,
    readonly parent: El | null,
    readonly tag = 'div',
  ) {}
  contains(other: El | null): boolean {
    for (let el = other; el; el = el.parent) if (el === this) return true;
    return false;
  }
  closest(tag: string): El | null {
    return this.tag === tag ? this : (this.parent?.closest(tag) ?? null);
  }
  matches(selector: string): boolean {
    expect(selector).toBe(':focus-visible');
    return this.ownerDocument.activeElement === this && this.ownerDocument.keyboard;
  }
  /** As in a browser, a hidden element does not take focus. */
  focus(): void {
    if (!this.hidden) this.ownerDocument.activeElement = this;
  }
  /** Hides it; focus it had is lost to the page. */
  hide(): void {
    this.hidden = true;
    if (this.ownerDocument.activeElement === this) this.ownerDocument.activeElement = this.ownerDocument.body;
  }
}

/** What each test starts from: the map with an edge pointer on it, and a button in the top bar. */
function scene() {
  const page = new Page();
  const bar = new El(page, page.body, 'header');
  const main = new El(page, page.body, 'main');
  const pointer = new El(page, main, 'button');
  const time = new El(page, bar, 'button');

  /** A building's pill, and its popup with what is in it. */
  const place = () => {
    const pill = new El(page, main, 'button');
    const popup = new El(page, main);
    const title = new El(page, popup, 'h2');
    const row = new El(page, popup, 'button');
    const html = (el: El) => el as unknown as HTMLElement;
    const trail: FocusTrail = { opener: null, pill: html(pill), pending: false };
    return {
      pill,
      title,
      /** Something to press inside the popup. */
      row,
      pin: () => notePin(trail, html(popup)),
      show: () => takeFocus(trail, html(popup), html(title)),
      /** React takes it away: first its effects are undone, then its elements go, and focus inside goes with them. */
      remove: () => {
        leavePopup(trail, html(popup));
        if (popup.contains(page.activeElement)) page.activeElement = page.body;
      },
    };
  };
  const weldon = place();
  return {
    page,
    pointer,
    time,
    place,
    ...weldon,
    shut: async () => {
      weldon.remove();
      await Promise.resolve();
    },
  };
}

describe('opening', () => {
  test('from the keyboard: focus moves to the title, and closing gives it back to the pill', async () => {
    const s = scene();
    s.pill.focus();
    s.pin();
    s.show();
    expect(s.page.activeElement).toBe(s.title);
    await s.shut();
    expect(s.page.activeElement).toBe(s.pill);
  });

  test('with a mouse or a finger: focus stays where it is', () => {
    const s = scene();
    s.page.keyboard = false;
    s.pill.focus();
    s.pin();
    s.show();
    expect(s.page.activeElement).toBe(s.pill);
  });

  test('by clicking the building itself, with nothing focused: nothing is', () => {
    const s = scene();
    s.pin();
    s.show();
    expect(s.page.activeElement).toBe(s.page.body);
  });

  test('focus moves in once: later updates leave the reader where they are', () => {
    const s = scene();
    s.pill.focus();
    s.pin();
    s.show();
    s.row.focus();
    s.show();
    expect(s.page.activeElement).toBe(s.row);
  });
});

describe('after a glide from an edge pointer, which hides once its building is in view', () => {
  test('focus was lost with it: it still moves in, and comes back to the pill', async () => {
    const s = scene();
    s.pointer.focus();
    s.pin();
    s.pointer.hide();
    s.show();
    expect(s.page.activeElement).toBe(s.title);
    await s.shut();
    expect(s.page.activeElement).toBe(s.pill);
  });

  test('focus was handed to the pill: the same', async () => {
    const s = scene();
    s.pointer.focus();
    s.pin();
    s.pointer.hide();
    s.pill.focus();
    s.show();
    expect(s.page.activeElement).toBe(s.title);
    await s.shut();
    expect(s.page.activeElement).toBe(s.pill);
  });

  test('the pointer is still there: it gets focus back', async () => {
    const s = scene();
    s.pointer.focus();
    s.pin();
    s.show();
    await s.shut();
    expect(s.page.activeElement).toBe(s.pointer);
  });

  test('a mouse pressed it: focus does not move in, though the pointer has taken its own away with it', () => {
    const s = scene();
    s.page.keyboard = false;
    s.pointer.focus();
    s.pin();
    s.pointer.hide();
    s.show();
    expect(s.page.activeElement).toBe(s.page.body);
  });

  test('the reader has gone up to the top bar meanwhile: they stay there', () => {
    const s = scene();
    s.pointer.focus();
    s.pin();
    s.time.focus();
    s.show();
    expect(s.page.activeElement).toBe(s.time);
  });

  test('a tap has taken over from the keyboard meanwhile: focus stays put', () => {
    const s = scene();
    s.pointer.focus();
    s.pin();
    s.page.keyboard = false;
    s.pill.focus();
    s.show();
    expect(s.page.activeElement).toBe(s.pill);
  });
});

describe('closing', () => {
  test('a popup opened with the mouse and then used gives focus to the pill, not to nothing', async () => {
    const s = scene();
    s.pin();
    s.show();
    s.row.focus();
    await s.shut();
    expect(s.page.activeElement).toBe(s.pill);
  });

  test('a press inside a preview pins it: what was pressed is not taken for the opener', async () => {
    const s = scene();
    s.row.focus();
    s.pin();
    s.show();
    expect(s.page.activeElement).toBe(s.row);
    await s.shut();
    expect(s.page.activeElement).toBe(s.pill);
  });

  test('focus elsewhere is left alone', async () => {
    const s = scene();
    s.pill.focus();
    s.pin();
    s.show();
    s.time.focus();
    await s.shut();
    expect(s.page.activeElement).toBe(s.time);
  });

  test('so is focus that something else takes as the popup goes', async () => {
    const s = scene();
    s.pill.focus();
    s.pin();
    s.show();
    s.remove();
    s.time.focus();
    await Promise.resolve();
    expect(s.page.activeElement).toBe(s.time);
  });

  test('with everything it could go back to gone, it does not fail', async () => {
    const s = scene();
    s.pill.focus();
    s.pin();
    s.show();
    s.pill.hidden = true;
    await s.shut();
    expect(s.page.activeElement).toBe(s.page.body);
  });
});

describe('a place picked inside the popup, whose own popup replaces this one', () => {
  /** Weldon's popup, with a row in it pressed that opens Taylor's. Both changes are one update. */
  function pick(keyboard: boolean) {
    const s = scene();
    s.pill.focus();
    s.pin();
    s.show();
    s.page.keyboard = keyboard;
    s.row.focus();
    const taylor = s.place();
    s.remove();
    taylor.pin();
    return { s, taylor };
  }

  test('with the keyboard: focus moves on to the new title, and later to the new pill', async () => {
    const { s, taylor } = pick(true);
    await Promise.resolve();
    // Not back to Weldon's pill while the camera is on its way.
    expect(s.page.activeElement).toBe(s.page.body);
    taylor.show();
    expect(s.page.activeElement).toBe(taylor.title);
    taylor.remove();
    await Promise.resolve();
    expect(s.page.activeElement).toBe(taylor.pill);
  });

  test('with the mouse: focus moves nowhere', async () => {
    const { s, taylor } = pick(false);
    await Promise.resolve();
    taylor.show();
    expect(s.page.activeElement).toBe(s.page.body);
  });

  test('it is over with that: a later popup opened with the mouse is not mistaken for one', async () => {
    const { s, taylor } = pick(true);
    taylor.show();
    taylor.remove();
    await Promise.resolve();
    s.page.activeElement = s.page.body;
    s.page.keyboard = false;
    const law = s.place();
    law.pin();
    law.show();
    expect(s.page.activeElement).toBe(s.page.body);
  });
});
