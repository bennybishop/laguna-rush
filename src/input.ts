export type Controls = {
  throttle: number;
  steer: number;
  drift: boolean;
  boost: boolean;
  action: boolean;
};

export class InputController {
  private keys = new Set<string>();
  private touches = new Set<string>();
  private stickSteer = 0;
  private stickThrottle = 0;
  private actionLatch = false;

  constructor() {
    window.addEventListener("keydown", (event) => {
      this.keys.add(event.code);
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) event.preventDefault();
    });
    window.addEventListener("keyup", (event) => this.keys.delete(event.code));
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.touches.clear();
    });

    document.querySelectorAll<HTMLButtonElement>("[data-control]").forEach((button) => {
      const control = button.dataset.control!;
      const press = (event: PointerEvent) => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        this.touches.add(control);
      };
      const release = (event: PointerEvent) => {
        event.preventDefault();
        this.touches.delete(control);
      };
      const preventNativeGesture = (event: Event) => event.preventDefault();
      button.addEventListener("pointerdown", press);
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("lostpointercapture", release);
      button.addEventListener("contextmenu", preventNativeGesture);
      button.addEventListener("selectstart", preventNativeGesture);
      button.addEventListener("dragstart", preventNativeGesture);
    });

    const stick = document.querySelector<HTMLElement>("[data-drive-stick]");
    const knob = document.querySelector<HTMLElement>("#drive-stick-knob");
    if (stick && knob) {
      let activePointer: number | null = null;

      const updateStick = (event: PointerEvent) => {
        const bounds = stick.getBoundingClientRect();
        const radius = Math.max(1, Math.min(bounds.width, bounds.height) * .36);
        let x = event.clientX - (bounds.left + bounds.width / 2);
        let y = event.clientY - (bounds.top + bounds.height / 2);
        const length = Math.hypot(x, y);
        if (length > radius) {
          x = x / length * radius;
          y = y / length * radius;
        }

        this.stickSteer = Math.abs(x / radius) < .1 ? 0 : x / radius;
        // Up is acceleration. Pulling slightly down coasts; a strong pull reverses.
        const vertical = -y / radius;
        this.stickThrottle = vertical >= 0 ? vertical : vertical < -.55 ? vertical * .65 : 0;
        knob.style.transform = `translate(${x}px, ${y}px)`;
      };

      const resetStick = () => {
        activePointer = null;
        this.stickSteer = 0;
        this.stickThrottle = 0;
        knob.style.transform = "translate(0, 0)";
        stick.classList.remove("active");
      };

      stick.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        if (activePointer !== null) return;
        activePointer = event.pointerId;
        stick.setPointerCapture(event.pointerId);
        stick.classList.add("active");
        updateStick(event);
      });
      stick.addEventListener("pointermove", (event) => {
        if (event.pointerId !== activePointer) return;
        event.preventDefault();
        updateStick(event);
      });
      stick.addEventListener("pointerup", (event) => {
        if (event.pointerId === activePointer) resetStick();
      });
      stick.addEventListener("pointercancel", resetStick);
      stick.addEventListener("lostpointercapture", resetStick);
      stick.addEventListener("contextmenu", (event) => event.preventDefault());
      stick.addEventListener("selectstart", (event) => event.preventDefault());
    }
  }

  read(): Controls {
    const pads = navigator.getGamepads?.() ?? [];
    const pad = pads.find(Boolean);
    let steer = 0;
    let throttle = 0;
    let drift = false;
    let boost = false;
    let action = false;

    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft") || this.touches.has("left")) steer -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight") || this.touches.has("right")) steer += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp") || this.touches.has("throttle")) throttle += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) throttle -= 0.65;
    drift = this.keys.has("Space") || this.touches.has("drift");
    boost = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.touches.has("boost");
    action = this.keys.has("KeyE") || this.touches.has("action");

    if (Math.abs(this.stickSteer) > Math.abs(steer)) steer = this.stickSteer;
    if (Math.abs(this.stickThrottle) > Math.abs(throttle)) throttle = this.stickThrottle;

    if (pad) {
      const axis = Math.abs(pad.axes[0] ?? 0) > 0.12 ? pad.axes[0] : 0;
      steer = Math.abs(axis) > Math.abs(steer) ? axis : steer;
      const padThrottle = Math.max(pad.buttons[7]?.value ?? 0, pad.buttons[0]?.pressed ? 1 : 0);
      const padBrake = pad.buttons[6]?.value ?? 0;
      throttle = Math.abs(padThrottle - padBrake) > Math.abs(throttle) ? padThrottle - padBrake : throttle;
      drift ||= Boolean(pad.buttons[1]?.pressed);
      boost ||= Boolean(pad.buttons[2]?.pressed || pad.buttons[5]?.pressed);
      action ||= Boolean(pad.buttons[0]?.pressed);
    }

    const freshAction = action && !this.actionLatch;
    this.actionLatch = action;
    return { throttle, steer, drift, boost, action: freshAction };
  }
}
