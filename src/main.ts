import "./styles.css";
import { LagunaRush } from "./game";

const container = document.querySelector<HTMLDivElement>("#game")!;
const playButton = document.querySelector<HTMLButtonElement>("#play-button")!;
const bootMessage = document.querySelector<HTMLElement>("#boot-message")!;

try {
  const game = new LagunaRush(container);
  playButton.addEventListener("click", () => game.enterGame());
} catch (error) {
  console.error(error);
  playButton.textContent = "3D ERROR";
  playButton.disabled = true;
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  bootMessage.textContent = `The 3D engine could not start: ${message}`;
  bootMessage.classList.add("boot-error");
  const panel = document.querySelector<HTMLElement>("#runtime-error")!;
  panel.textContent = `3D LOAD ERROR\n${message}`;
  panel.classList.remove("hidden");
}
