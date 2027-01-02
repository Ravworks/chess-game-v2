// The keys of a computer. Each presses a button, so that a key can do nothing the
// button cannot: not while it is hidden or off.

/**
 * `letters` gives the button of each letter, and `play` the one Space presses while it
 * is on the screen.
 */
export function pressKeys(
  letters: Readonly<Record<string, HTMLButtonElement>>,
  play: HTMLButtonElement,
): void {
  const shown = (one: HTMLButtonElement) => !one.closest("[hidden]");
  /** With these held, a key is the browser's. */
  const taken = (event: KeyboardEvent) => event.altKey || event.ctrlKey || event.metaKey;

  document.addEventListener("keydown", (event) => {
    if (taken(event)) return;
    if (event.key === " ") {
      if (!shown(play)) return;
      // Nor does it press the button that has the focus, or scroll.
      event.preventDefault();
      if (!event.repeat) play.click();
      return;
    }
    const one = letters[event.key.toLowerCase()];
    if (one && !event.repeat && shown(one)) one.click();
  });
  // Some browsers press a button when Space is let go.
  document.addEventListener("keyup", (event) => {
    if (event.key === " " && !taken(event) && shown(play)) event.preventDefault();
  });
}
