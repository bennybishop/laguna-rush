import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { InputController } from "./input";
import { PlayerBoat, type BoatFrame } from "./boat";
import { VeniceWorld, type Dock } from "./world";

type Mode = "boot" | "free" | "shift" | "results";
type Passenger = {
  name: string;
  type: string;
  emoji: string;
  pickup: string;
  delivery: string;
  fragile: boolean;
  thrill: boolean;
};
type Mission = { passenger: Passenger; from: Dock; to: Dock; fare: number; mood: number; elapsed: number };

const PASSENGERS: Passenger[] = [
  { name: "Gina Turbo", type: "OPERA STAR", emoji: "🎭", pickup: "I'm late. Make that engine sing!", delivery: "Faster, maestro! Faster!", fragile: false, thrill: true },
  { name: "Nonna Rosa", type: "NONNA IN A HURRY", emoji: "👵", pickup: "To Rialto—and not a scratch on my groceries!", delivery: "Piano, ragazzo... PIANO!", fragile: true, thrill: false },
  { name: "Marco Flash", type: "STUNT TOURIST", emoji: "📸", pickup: "Show me the shortcuts the guidebooks hide!", delivery: "Closer to the wall! The photo will be incredible!", fragile: false, thrill: true },
  { name: "Chef Cannoli", type: "FRAGILE DELIVERY", emoji: "🍰", pickup: "This tiramisu must arrive in one piece. One piece!", delivery: "The cream won't survive another hit!", fragile: true, thrill: false },
  { name: "Il Piccione", type: "MYSTERIOUS PASSENGER", emoji: "🕶️", pickup: "Don't ask questions. And avoid the black gondolas.", delivery: "They're behind us... probably.", fragile: false, thrill: true },
  { name: "Luca Love", type: "LOST ROMANTIC", emoji: "🌹", pickup: "Hurry! My declaration starts in three minutes!", delivery: "If we survive, it'll be even more romantic.", fragile: false, thrill: true },
];

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export class LagunaRush {
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(67, innerWidth / innerHeight, .1, 500);
  private renderer = new THREE.WebGLRenderer({
    antialias: false,
    powerPreference: "high-performance",
  });
  private composer!: EffectComposer;
  private bloomPass!: UnrealBloomPass;
  private world: VeniceWorld;
  private boat: PlayerBoat;
  private input = new InputController();
  private clock = new THREE.Clock();
  private mode: Mode = "boot";
  private shiftTime = 600;
  private shiftMoney = 0;
  private rides = 0;
  private mission: Mission | null = null;
  private passengerMeshes = new Map<string, THREE.Group>();
  private combo = 1;
  private bestCombo = 1;
  private comboHeat = 0;
  private comboGrace = 0;
  private lastDriftAward = 0;
  private interactionCooldown = 0;
  private trafficHitCooldown = 0;
  private impactCooldown = 0;
  private impactShake = 0;
  private stylePoints = 0;
  private stuntActive = false;
  private stuntAirTime = 0;
  private stuntGrindTime = 0;
  private stuntBonus = 0;
  private stuntHadGrind = false;
  private stuntRoof = false;
  private stuntFailed = false;
  private toastTimer = 0;
  private active = true;
  private frameErrorShown = false;
  private minimap = $("minimap") as HTMLCanvasElement;
  private audio: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;

  constructor(container: HTMLElement) {
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = .92;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.renderer.domElement.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      this.showRuntimeError("The WebGL context was lost. Reload the page to restart the 3D engine.");
    });
    this.renderer.domElement.addEventListener("webglcontextrestored", () => {
      $("runtime-error").classList.add("hidden");
      this.frameErrorShown = false;
    });
    container.appendChild(this.renderer.domElement);
    this.world = new VeniceWorld(this.scene);
    this.boat = new PlayerBoat(this.scene, this.world.start);
    this.boat.heading = Math.PI / 2;
    this.boat.group.rotation.y = this.boat.heading;
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const coarsePointer = matchMedia("(pointer: coarse)").matches;
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), coarsePointer ? .26 : .36, .24, .82);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
    this.createPassengers();
    this.bindUI();
    this.resize();
    window.addEventListener("resize", () => this.resize());
    const initialForward = new THREE.Vector3(Math.sin(this.boat.heading), 0, Math.cos(this.boat.heading));
    this.camera.position.copy(this.boat.group.position).addScaledVector(initialForward, -13).add(new THREE.Vector3(0, 8, 0));
    this.camera.lookAt(this.boat.group.position.clone().addScaledVector(initialForward, 5).add(new THREE.Vector3(0, 1.3, 0)));
    this.composer.render();
    this.loop();
  }

  private showRuntimeError(message: string) {
    if (this.frameErrorShown) return;
    this.frameErrorShown = true;
    const panel = $("runtime-error");
    panel.textContent = `3D ENGINE ERROR\n${message}`;
    panel.classList.remove("hidden");
  }

  private bindUI() {
    $("shift-button").addEventListener("click", () => this.startShift());
    $("continue-button").addEventListener("click", () => this.returnToFreeRoam());
  }

  enterGame() {
    if (this.mode === "free") return;
    this.mode = "free";
    $("boot").classList.add("hidden");
    $("hud").classList.remove("hidden");
    $("speedometer").classList.remove("hidden");
    $("style-score").classList.remove("hidden");
    $("free-roam").classList.remove("hidden");
    $("help").classList.remove("hidden");
    this.startAudio();
  }

  deactivate() {
    if (!this.active) return;
    this.active = false;
    this.engineOsc?.stop();
    void this.audio?.close();
    this.renderer.dispose();
    this.composer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private startAudio() {
    try {
      this.audio = new AudioContext();
      this.engineOsc = this.audio.createOscillator();
      this.engineGain = this.audio.createGain();
      this.engineOsc.type = "sawtooth";
      this.engineOsc.frequency.value = 55;
      this.engineGain.gain.value = .025;
      this.engineOsc.connect(this.engineGain).connect(this.audio.destination);
      this.engineOsc.start();
    } catch { /* Audio is optional. */ }
  }

  private beep(frequency = 640) {
    if (!this.audio) return;
    const oscillator = this.audio.createOscillator();
    const gain = this.audio.createGain();
    oscillator.type = "square";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(.05, this.audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, this.audio.currentTime + .14);
    oscillator.connect(gain).connect(this.audio.destination);
    oscillator.start();
    oscillator.stop(this.audio.currentTime + .15);
  }

  private createPassengers() {
    this.world.docks.forEach((dock, index) => {
      const person = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(.32,.48,1.45,6), new THREE.MeshLambertMaterial({ color: dock.color, flatShading: true }));
      body.position.y = 1.05;
      const head = new THREE.Mesh(new THREE.SphereGeometry(.34,7,5), new THREE.MeshLambertMaterial({ color: index % 2 ? 0xa86343 : 0xd19a72, flatShading: true }));
      head.position.y = 2.05;
      const sign = new THREE.Mesh(new THREE.BoxGeometry(1.35,.55,.15), new THREE.MeshBasicMaterial({ color: 0xffd12d }));
      sign.position.set(0,2.9,0);
      person.add(body,head,sign);
      person.position.copy(dock.passengerPosition);
      person.userData.baseY = person.position.y;
      person.visible = false;
      this.scene.add(person);
      this.passengerMeshes.set(dock.id, person);
    });
  }

  private startShift() {
    this.mode = "shift";
    this.shiftTime = 600;
    this.shiftMoney = 0;
    this.rides = 0;
    this.combo = 1;
    this.bestCombo = 1;
    this.stylePoints = 0;
    this.stuntActive = false;
    this.stuntAirTime = 0;
    this.stuntGrindTime = 0;
    this.stuntBonus = 0;
    this.stuntRoof = false;
    this.mission = null;
    this.passengerMeshes.forEach((mesh) => mesh.visible = true);
    $("free-roam").classList.add("hidden");
    $("mission-card").classList.remove("hidden");
    this.setPassengerCard("📢", "DISPATCH", "SERVICE OPEN", "Passengers are waiting at the docks!");
    this.showToast("SERVICE OPEN · 10:00", 2.4);
    this.beep(880);
  }

  private returnToFreeRoam() {
    this.mode = "free";
    this.mission = null;
    this.passengerMeshes.forEach((mesh) => mesh.visible = false);
    $("results").classList.add("hidden");
    $("free-roam").classList.remove("hidden");
    $("mission-card").classList.add("hidden");
    $("objective").classList.add("hidden");
    $("combo").classList.add("hidden");
  }

  private endShift() {
    this.mode = "results";
    this.passengerMeshes.forEach((mesh) => mesh.visible = false);
    this.mission = null;
    const previous = Number(localStorage.getItem("laguna-rush-bank") || 0);
    localStorage.setItem("laguna-rush-bank", String(previous + this.shiftMoney));
    localStorage.setItem("laguna-rush-best", String(Math.max(Number(localStorage.getItem("laguna-rush-best") || 0), this.shiftMoney)));
    $("result-rides").textContent = String(this.rides);
    $("result-combo").textContent = `x${this.bestCombo}`;
    $("result-money").textContent = `€ ${Math.round(this.shiftMoney)}`;
    const rank = this.shiftMoney > 1800 ? "S" : this.shiftMoney > 1200 ? "A" : this.shiftMoney > 700 ? "B" : this.shiftMoney > 300 ? "C" : "D";
    $("result-rank").textContent = `RANK ${rank}`;
    $("results").classList.remove("hidden");
    $("objective").classList.add("hidden");
    $("mission-card").classList.add("hidden");
    this.beep(320);
  }

  private updateMission(dt: number, frame: BoatFrame) {
    if (this.mode !== "shift") return;
    this.shiftTime -= dt;
    if (this.shiftTime <= 0) {
      this.shiftTime = 0;
      this.endShift();
      return;
    }
    this.interactionCooldown = Math.max(0, this.interactionCooldown - dt);
    if (!this.mission) {
      let nearest: Dock | null = null;
      let distance = 6.2;
      this.world.docks.forEach((dock) => {
        const d = dock.position.distanceTo(this.boat.group.position);
        if (d < distance) { distance = d; nearest = dock; }
      });
      if (nearest && this.interactionCooldown <= 0 && frame.speed < 7) this.pickup(nearest);
      return;
    }

    this.mission.elapsed += dt;
    if (frame.collision > 5) {
      const penalty = this.mission.passenger.fragile ? .22 : .1;
      this.mission.mood = Math.max(.25, this.mission.mood - penalty);
      this.mission.fare = Math.max(30, this.mission.fare - frame.collision * 1.5);
      this.showToast(this.mission.passenger.fragile ? "THE TIRAMISU!  -TIP" : "OUCH!  -TIP", 1.2);
      this.breakCombo();
    }
    const distance = this.boat.group.position.distanceTo(this.mission.to.position);
    if (distance < 6.5 && frame.speed < 7 && this.interactionCooldown <= 0) this.deliver();
  }

  private pickup(dock: Dock) {
    const index = (this.world.docks.indexOf(dock) + this.rides) % PASSENGERS.length;
    const passenger = PASSENGERS[index];
    const choices = this.world.docks.filter((candidate) => candidate !== dock && candidate.position.distanceTo(dock.position) > 55);
    const to = choices[Math.floor(Math.random() * choices.length)] ?? this.world.docks[(index + 3) % this.world.docks.length];
    const distance = dock.position.distanceTo(to.position);
    this.mission = { passenger, from: dock, to, fare: 80 + distance * 1.35, mood: 1, elapsed: 0 };
    this.passengerMeshes.get(dock.id)!.visible = false;
    to.marker.scale.setScalar(1.5);
    $("objective").classList.remove("hidden");
    this.setPassengerCard(passenger.emoji, passenger.type, passenger.name, passenger.pickup);
    this.showToast(`GO TO ${to.name.toUpperCase()}!`, 1.8);
    this.interactionCooldown = 1.5;
    this.beep(760);
  }

  private deliver() {
    if (!this.mission) return;
    const mission = this.mission;
    const speedBonus = Math.max(0, 110 - mission.elapsed) * .75;
    const comboBonus = 1 + (this.combo - 1) * .18;
    const payout = Math.round((mission.fare + speedBonus) * mission.mood * comboBonus);
    this.shiftMoney += payout;
    this.rides++;
    this.shiftTime = Math.min(600, this.shiftTime + 12);
    mission.to.marker.scale.setScalar(1);
    this.passengerMeshes.get(mission.from.id)!.visible = true;
    this.setPassengerCard("💶", "RIDE COMPLETE", `€ ${payout}`, mission.mood > .8 ? "Perfetto! That's what I call a show." : "We're alive. That's something.");
    this.showToast(`+ €${payout} · +12 SECONDS`, 2.1);
    this.mission = null;
    $("objective").classList.add("hidden");
    this.interactionCooldown = 2.2;
    this.beep(1040);
  }

  private setPassengerCard(emoji: string, type: string, name: string, line: string) {
    $("portrait").textContent = emoji;
    $("passenger-type").textContent = type;
    $("passenger-name").textContent = name;
    $("passenger-line").textContent = line;
  }

  private updateCombo(dt: number, frame: BoatFrame) {
    this.comboGrace -= dt;
    this.lastDriftAward -= dt;
    const wallDistance = this.world.nearestWallDistance(this.boat.group.position);
    if (frame.drifting && frame.speed > 9 && wallDistance < 5 && this.lastDriftAward <= 0) {
      this.addCombo(wallDistance < 2.8 ? "WALL SKIM!" : "DRIFT!", wallDistance < 2.8 ? 1.15 : .7);
      this.lastDriftAward = .55;
    }
    if (frame.boosting && frame.speed > 23 && this.lastDriftAward <= 0) {
      this.addCombo("TURBO FLOW !", .45);
      this.lastDriftAward = .7;
    }
    if (this.comboGrace <= 0) {
      this.comboHeat = Math.max(0, this.comboHeat - dt * .45);
      if (this.comboHeat <= 0) this.combo = 1;
    }
    $("combo").classList.toggle("hidden", this.combo <= 1);
    $("combo-value").textContent = `x${this.combo}`;
  }

  private addCombo(label: string, heat: number) {
    this.comboHeat = Math.min(8, this.comboHeat + heat);
    this.combo = Math.min(8, 1 + Math.floor(this.comboHeat));
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.comboGrace = 2.8;
    $("combo-label").textContent = label;
  }

  private breakCombo() {
    this.combo = 1;
    this.comboHeat = 0;
    this.comboGrace = 0;
  }

  private awardStyle(label: string, basePoints: number, heat: number) {
    const points = Math.round(basePoints * (1 + (this.combo - 1) * .35));
    this.stylePoints += points;
    if (this.mode === "shift") this.shiftMoney += Math.round(points * .12);
    this.addCombo(label, heat);
    this.showToast(`${label}  +${points} STYLE`, 1.8);
    this.beep(940 + Math.min(420, this.combo * 45));
  }

  private updateStunts(frame: BoatFrame) {
    if (frame.jumped) {
      this.stuntActive = true;
      this.stuntAirTime = 0;
      this.stuntGrindTime = 0;
      this.stuntBonus = 0;
      this.stuntHadGrind = false;
      this.stuntRoof = false;
      this.stuntFailed = false;
      this.showToast("RAMP! HOLD YOUR LINE", 1.1);
      this.beep(720);
    }
    if (this.stuntActive && frame.airborne) this.stuntAirTime = Math.max(this.stuntAirTime, frame.airTime);
    if (frame.grindStarted) {
      this.stuntActive = true;
      this.stuntHadGrind = true;
      this.stuntRoof ||= frame.grindKind === "roof";
      this.stuntAirTime = Math.max(this.stuntAirTime, frame.airTime);
      this.showToast(frame.grindKind === "roof" ? "ROOFTOP GRIND!" : "RAIL LOCKED!", 1.1);
      this.beep(1180);
    }
    if (this.stuntActive && frame.grinding) this.stuntGrindTime = Math.max(this.stuntGrindTime, frame.grindTime);
    if (frame.grindEnded) this.showToast("RAIL EXIT · STICK THE LANDING!", 1.05);
    if (!frame.landed || !this.stuntActive) return;

    if (frame.landingClean && !this.stuntFailed) {
      const jumpPoints = 130 + this.stuntAirTime * 145;
      const grindPoints = this.stuntGrindTime * 260 + (this.stuntHadGrind ? 220 : 0) + this.stuntBonus;
      const label = this.stuntRoof ? "ROOFTOP FLOW!" : this.stuntHadGrind ? "VENICE GRIND!" : this.stuntAirTime > 1.25 ? "BIG AIR!" : "CLEAN LANDING!";
      this.awardStyle(label, Math.round(jumpPoints + grindPoints), Math.min(2.7, .75 + this.stuntAirTime * .32 + this.stuntGrindTime * .55));
    } else {
      this.showToast("STUNT FAILED · COMBO LOST", 1.5);
      this.breakCombo();
    }
    this.stuntActive = false;
    this.stuntAirTime = 0;
    this.stuntGrindTime = 0;
    this.stuntBonus = 0;
    this.stuntHadGrind = false;
    this.stuntRoof = false;
    this.stuntFailed = false;
  }

  private updateTraffic(dt: number, frame: BoatFrame) {
    this.trafficHitCooldown = Math.max(0, this.trafficHitCooldown-dt);
    for (const position of this.world.trafficPositions()) {
      const distance = Math.hypot(position.x - this.boat.group.position.x, position.z - this.boat.group.position.z);
      const clearsTraffic = frame.grinding || (frame.airborne && this.boat.group.position.y > 1.45);
      if (distance < 3.2 && clearsTraffic && this.trafficHitCooldown <= 0) {
        this.trafficHitCooldown = .9;
        if (this.stuntActive) this.stuntBonus += 220;
        this.showToast("BOAT CLEARED · STICK THE LANDING!", 1.15);
        this.beep(1280);
      } else if (distance < 3.2 && this.trafficHitCooldown <= 0) {
        const push = new THREE.Vector2(
          this.boat.group.position.x - position.x,
          this.boat.group.position.z - position.z,
        );
        if (push.lengthSq() < .01) push.set(Math.sin(this.boat.heading + Math.PI / 2), Math.cos(this.boat.heading + Math.PI / 2));
        push.normalize();
        this.boat.velocity.multiplyScalar(.62).addScaledVector(push, 6);
        this.trafficHitCooldown = 1;
        this.stuntFailed = this.stuntActive;
        this.triggerImpact("SCUSI! BOAT HIT", 170);
        this.breakCombo();
      } else if (distance < 5.2 && this.boat.velocity.length() > 13 && this.lastDriftAward <= 0) {
        this.addCombo("NEAR MISS!", .9);
        this.lastDriftAward = .8;
      }
    }
  }

  private updateImpact(dt: number, frame: BoatFrame) {
    this.impactCooldown = Math.max(0, this.impactCooldown - dt);
    this.impactShake = Math.max(0, this.impactShake - dt * 2.8);
    if (frame.rescued) {
      this.showToast("SPLASH! BACK IN THE WATER", 1.35);
      this.beep(520);
      this.impactShake = Math.max(this.impactShake, .22);
      return;
    }
    if (frame.collision > 4 && this.impactCooldown <= 0) {
      this.stuntFailed = this.stuntActive;
      const label = frame.collisionKind === "gate" ? "HIGH-TIDE BARRIER!" : frame.collisionKind === "building" ? "BOOM! FACADE HIT" : "SCRRCH! QUAY SCRAPED";
      this.triggerImpact(label, frame.collisionKind === "gate" ? 120 : 210);
      this.impactCooldown = .55;
    }
  }

  private triggerImpact(label: string, frequency: number) {
    this.showToast(label, 1);
    this.beep(frequency);
    this.impactShake = Math.max(this.impactShake, .48);
    const flash = $("impact-flash");
    flash.classList.remove("hit");
    void flash.offsetWidth;
    flash.classList.add("hit");
  }

  private showToast(text: string, duration: number) {
    $("toast").textContent = text;
    $("toast").classList.remove("hidden");
    this.toastTimer = duration;
  }

  private updateUI(frame: BoatFrame) {
    const stuntStatus = frame.grinding ? "GRIND !" : frame.airborne ? "AIR !" : frame.drifting ? "DRIFT !" : "";
    $("drift-status").textContent = stuntStatus;
    $("drift-status").classList.toggle("hidden", !stuntStatus);
    $("speed").textContent = String(Math.round(frame.speed * 4.7));
    $("boost-level").style.width = `${frame.boost * 100}%`;
    $("style-points").textContent = String(Math.round(this.stylePoints));
    this.bloomPass.strength = THREE.MathUtils.lerp(this.bloomPass.strength, .3 + (frame.boosting ? .12 : 0) + (frame.grinding ? .16 : 0), .08);
    const speedFx = Math.max(0, Math.min(.62, (frame.speed - 17) / 40)) + (frame.boosting ? .24 : 0);
    $("speed-lines").style.opacity = String(Math.min(.82, speedFx));
    $("time").textContent = this.mode === "shift" ? `${Math.floor(this.shiftTime/60)}:${String(Math.floor(this.shiftTime%60)).padStart(2,"0")}` : "FREE ROAM";
    const bank = Number(localStorage.getItem("laguna-rush-bank") || 0);
    $("money").textContent = `€ ${Math.round(this.mode === "shift" ? this.shiftMoney : bank)}`;
    $("tide-level").style.width = `${10 + this.world.tide*90}%`;
    const gatesClosed = this.world.tide > .68;
    $("tide").classList.toggle("danger", gatesClosed);
    $("tide-name").textContent = gatesClosed ? "HIGH · BARRIERS" : this.world.tideName;
    $("tide-name").style.color = this.world.tide > .67 ? "#ff7b63" : "#76dbff";
    if (this.mission) {
      const delta = this.mission.to.position.clone().sub(this.boat.group.position);
      const targetAngle = Math.atan2(delta.x, delta.z);
      const relative = targetAngle - this.boat.heading;
      // The glyph points down by default, so add half a turn before applying
      // the target angle. Without it the arrow indicates the opposite route.
      $("objective-arrow").style.transform = `rotate(${Math.PI - relative}rad)`;
      $("destination").textContent = this.mission.to.name.toUpperCase();
      $("distance").textContent = `${Math.round(delta.length())} m`;
    }
  }

  private updateCamera(dt: number, frame: BoatFrame) {
    const forward = new THREE.Vector3(Math.sin(this.boat.heading),0,Math.cos(this.boat.heading));
    const speedRatio = Math.min(1, frame.speed / 48);
    const targetFov = 67 + speedRatio * 18 + (frame.boosting ? 5 : 0);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 5));
    this.camera.updateProjectionMatrix();
    const desired = this.boat.group.position.clone().addScaledVector(forward, -12 - speedRatio * 2.5).add(new THREE.Vector3(0,7.2 + speedRatio * 1.2,0));
    if (frame.boosting) {
      desired.x += Math.sin(performance.now() * .065) * .14;
      desired.y += Math.cos(performance.now() * .08) * .08;
    }
    if (this.impactShake > 0) {
      desired.x += (Math.random() - .5) * this.impactShake * 1.8;
      desired.y += (Math.random() - .5) * this.impactShake;
      desired.z += (Math.random() - .5) * this.impactShake * 1.8;
    }
    this.camera.position.lerp(desired, 1-Math.pow(.003,dt));
    const look = this.boat.group.position.clone().addScaledVector(forward,4 + speedRatio * 6).add(new THREE.Vector3(0,1.3,0));
    this.camera.lookAt(look);
  }

  private drawMinimap() {
    const ctx = this.minimap.getContext("2d")!;
    const w=this.minimap.width,h=this.minimap.height;
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle="#0d5962"; ctx.fillRect(0,0,w,h);
    const map=(x:number,z:number)=>({x:(x+260)/520*w,y:(z+230)/460*h});
    ctx.fillStyle="#bca982";
    this.world.islands.forEach((island)=>{const p=map(island.x-island.w/2,island.z-island.d/2);ctx.fillRect(p.x,p.y,island.w/520*w,island.d/460*h);});
    this.world.docks.forEach((dock)=>{const p=map(dock.position.x,dock.position.z);ctx.fillStyle=`#${dock.color.toString(16).padStart(6,"0")}`;ctx.fillRect(p.x-2,p.y-2,4,4);});
    if(this.mission){const p=map(this.mission.to.position.x,this.mission.to.position.z);ctx.strokeStyle="#ffc400";ctx.lineWidth=3;ctx.beginPath();ctx.arc(p.x,p.y,6,0,Math.PI*2);ctx.stroke();}
    const p=map(this.boat.group.position.x,this.boat.group.position.z);
    ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.PI-this.boat.heading);ctx.fillStyle="#68ff48";ctx.strokeStyle="#071820";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-8);ctx.lineTo(5,6);ctx.lineTo(-5,6);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  }

  private resize() {
    const scale = matchMedia("(pointer: coarse)").matches ? .62 : .74;
    const width = Math.max(320, Math.floor(innerWidth * scale));
    const height = Math.max(240, Math.floor(innerHeight * scale));
    this.renderer.setSize(width,height,false);
    this.composer.setSize(width,height);
    this.camera.aspect=innerWidth/innerHeight;
    this.camera.updateProjectionMatrix();
  }

  private loop = () => {
    if (!this.active) return;
    requestAnimationFrame(this.loop);
    try {
      const dt=Math.min(.033,this.clock.getDelta());
      this.world.update(dt);
      const controls=this.mode === "boot" || this.mode === "results" ? {throttle:0,steer:0,drift:false,boost:false,action:false} : this.input.read();
      const frame=this.boat.update(dt,controls,this.world.colliders,this.world.ramps,this.world.grindRails);
      this.updateImpact(dt,frame);
      this.updateTraffic(dt,frame);
      this.updateMission(dt,frame);
      this.updateStunts(frame);
      this.updateCombo(dt,frame);
      this.updateCamera(dt,frame);

      // Render the world before optional HUD canvases. A minimap or audio error
      // must never be able to leave the main 3D canvas black.
      this.composer.render();

      this.updateUI(frame);
      this.drawMinimap();
      this.passengerMeshes.forEach((mesh)=>{mesh.rotation.y+=dt*.8;mesh.position.y=(mesh.userData.baseY as number)+Math.sin(performance.now()*.004+mesh.position.x)*.13;});
      if(this.toastTimer>0){this.toastTimer-=dt;if(this.toastTimer<=0)$("toast").classList.add("hidden");}
      if(this.engineOsc&&this.engineGain&&this.audio){this.engineOsc.frequency.setTargetAtTime(48+frame.speed*5.5,this.audio.currentTime,.05);this.engineGain.gain.setTargetAtTime(this.mode==="boot"?0:.018+frame.speed*.0012,this.audio.currentTime,.08);}
    } catch (error) {
      console.error(error);
      const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      this.showRuntimeError(message);
    }
  };
}
