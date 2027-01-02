// Every button answers a press at once. The browser's own :active is late or missing
// with a finger, so the press is noted here.
export function answerPresses(): void {
  let pressed: Element | null = null;
  const release = () => {
    pressed?.classList.remove("pressed");
    pressed = null;
  };
  document.addEventListener("pointerdown", (event) => {
    release();
    const button = (event.target as Element).closest("button");
    if (!button || button.disabled || event.button !== 0) return;
    pressed = button;
    button.classList.add("pressed");
  });
  for (const type of ["pointerup", "pointercancel"]) {
    document.addEventListener(type, release);
  }
  window.addEventListener("blur", release);
}
