export function button(text: string, pressed?: () => void): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.textContent = text;
  if (pressed) element.addEventListener("click", pressed);
  return element;
}
