import * as THREE from "three";
import type { Controls } from "./input";
import type { Collider, GrindRail, Ramp } from "./world";

export type BoatFrame = {
  speed: number;
  drifting: boolean;
  boosting: boolean;
  boost: number;
  collision: number;
  collisionKind: Collider["kind"] | null;
  jumped: boolean;
  airborne: boolean;
  landed: boolean;
  landingClean: boolean;
  airTime: number;
  grinding: boolean;
  grindStarted: boolean;
  grindEnded: boolean;
  grindTime: number;
  grindKind: GrindRail["kind"] | null;
  rescued: boolean;
};

export class PlayerBoat {
  readonly group = new THREE.Group();
  readonly velocity = new THREE.Vector2();
  heading = 0;
  boost = 1;
  private wake: THREE.Mesh[] = [];
  private driftSpray: THREE.Mesh[] = [];
  private sparks: THREE.Mesh[] = [];
  private shadow: THREE.Mesh;
  private verticalVelocity = 0;
  private airborne = false;
  private airTime = 0;
  private activeRail: GrindRail | null = null;
  private grindDirection = 1;
  private grindTime = 0;
  private rampCooldown = 0;
  private lastSafeWater = new THREE.Vector3();
  private lastSafeHeading = 0;
  private shoreStuckTime = 0;
  private rescueCooldown = 0;

  constructor(scene: THREE.Scene, start: THREE.Vector3) {
    const wood = new THREE.MeshLambertMaterial({ color: 0x9e4f2e, flatShading: true });
    const cream = new THREE.MeshLambertMaterial({ color: 0xe5d0a4, flatShading: true });
    const dark = new THREE.MeshLambertMaterial({ color: 0x15232a, flatShading: true });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, .75, 6.6), wood);
    hull.position.y = .65;
    this.group.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3, 5), wood);
    bow.rotation.x = Math.PI / 2;
    bow.position.set(0,.62,4.15);
    this.group.add(bow);
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(2.45,.65,2.4),cream);
    cockpit.position.set(0,1.05,.4);
    this.group.add(cockpit);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.2,.6,.18),dark);
    glass.position.set(0,1.65,-.9);
    glass.rotation.x = -.28;
    this.group.add(glass);
    const driver = new THREE.Mesh(new THREE.CylinderGeometry(.3,.42,1.2,6),new THREE.MeshLambertMaterial({color:0x29394a}));
    driver.position.set(-.55,1.8,.55);
    this.group.add(driver);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.31,7,5),new THREE.MeshLambertMaterial({color:0xc8875e,flatShading:true}));
    head.position.set(-.55,2.55,.55);
    this.group.add(head);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(.9,.45,.06),new THREE.MeshBasicMaterial({color:0x52bb58}));
    flag.position.set(0,1.45,-3.5);
    this.group.add(flag);
    this.group.position.copy(start);
    this.lastSafeWater.copy(start).setY(.47);
    scene.add(this.group);

    const wakeMat = new THREE.MeshBasicMaterial({ color: 0xdafcff, transparent: true, opacity: .35, depthWrite: false });
    for (let i = 0; i < 8; i++) {
      const wake = new THREE.Mesh(new THREE.PlaneGeometry(.45 + i*.18, 1.2), wakeMat.clone());
      wake.rotation.x = -Math.PI/2;
      wake.position.set((i%2?1:-1)*(.8+i*.05),.08,-3.5-i*.7);
      this.group.add(wake);
      this.wake.push(wake);
    }
    const sprayMat = new THREE.MeshBasicMaterial({ color: 0xd9fdff, transparent: true, opacity: .72, depthWrite: false, side: THREE.DoubleSide });
    for (const side of [-1, 1]) {
      const spray = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 6), sprayMat.clone());
      spray.rotation.x = -Math.PI / 2;
      spray.position.set(side * 1.35, .13, -5.4);
      spray.visible = false;
      this.group.add(spray);
      this.driftSpray.push(spray);
    }
    const sparkMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.5, .65, .05) });
    for (let index = 0; index < 9; index++) {
      const spark = new THREE.Mesh(new THREE.BoxGeometry(.08, .08, .55 + index * .04), sparkMaterial);
      spark.visible = false;
      this.group.add(spark);
      this.sparks.push(spark);
    }
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(2.4, 12),
      new THREE.MeshBasicMaterial({ color: 0x07151a, transparent: true, opacity: .26, depthWrite: false }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.set(start.x, .07, start.z);
    scene.add(this.shadow);
  }

  private nearestWaterPosition(origin: THREE.Vector3, colliders: Collider[]) {
    const shore = colliders.filter((collider) => collider.enabled && (collider.kind === "land" || collider.kind === "building"));
    const isWaterAt = (x: number, z: number) => {
      const minX = x - 1.15;
      const maxX = x + 1.15;
      const minZ = z - 1.45;
      const maxZ = z + 1.45;
      return !shore.some((collider) =>
        maxX > collider.box.min.x && minX < collider.box.max.x && maxZ > collider.box.min.z && minZ < collider.box.max.z
      );
    };
    const candidates: THREE.Vector3[] = [];
    const nearbyLand = shore.filter((collider) =>
      collider.kind === "land" &&
      origin.x > collider.box.min.x - 1.15 && origin.x < collider.box.max.x + 1.15 &&
      origin.z > collider.box.min.z - 1.45 && origin.z < collider.box.max.z + 1.45
    );
    const sourceLand = nearbyLand.length ? nearbyLand : shore.filter((collider) => collider.kind === "land");
    for (const collider of sourceLand) {
      candidates.push(
        new THREE.Vector3(collider.box.min.x - 1.42, .47, origin.z),
        new THREE.Vector3(collider.box.max.x + 1.42, .47, origin.z),
        new THREE.Vector3(origin.x, .47, collider.box.min.z - 1.72),
        new THREE.Vector3(origin.x, .47, collider.box.max.z + 1.72),
      );
    }
    let valid = candidates.filter((candidate) => isWaterAt(candidate.x, candidate.z));
    if (!valid.length) {
      for (let radius = 2; radius <= 70 && !valid.length; radius += 2) {
        for (let index = 0; index < 32; index++) {
          const angle = index / 32 * Math.PI * 2;
          const candidate = new THREE.Vector3(origin.x + Math.cos(angle) * radius, .47, origin.z + Math.sin(angle) * radius);
          if (isWaterAt(candidate.x, candidate.z)) valid.push(candidate);
        }
      }
    }
    valid.sort((a, b) => a.distanceToSquared(origin) - b.distanceToSquared(origin));
    return valid[0]?.clone() ?? this.lastSafeWater.clone();
  }

  reset(position: THREE.Vector3) {
    this.group.position.copy(position);
    this.velocity.set(0,0);
    this.heading = 0;
    this.verticalVelocity = 0;
    this.airborne = false;
    this.activeRail = null;
    this.airTime = 0;
    this.grindTime = 0;
    this.lastSafeWater.copy(position).setY(.47);
    this.lastSafeHeading = this.heading;
    this.shoreStuckTime = 0;
    this.rescueCooldown = 0;
    this.group.rotation.set(0,0,0);
  }

  update(dt: number, input: Controls, colliders: Collider[], ramps: Ramp[], grindRails: GrindRail[]): BoatFrame {
    const previous = this.group.position.clone();
    const speed = this.velocity.length();
    let jumped = false;
    let landed = false;
    let landingClean = false;
    let grindStarted = false;
    let grindEnded = false;
    let rescued = false;
    this.rampCooldown = Math.max(0, this.rampCooldown - dt);
    this.rescueCooldown = Math.max(0, this.rescueCooldown - dt);
    // A drift is intentional: the player must steer and hold the drift control.
    // The low threshold lets the boat start sliding quickly instead of hiding the mechanic.
    const drifting = !this.airborne && !this.activeRail && input.drift && Math.abs(input.steer) > .12 && speed > 2.5;
    const canBoost = input.boost && this.boost > .02 && speed > 2;
    const turnPower = (0.65 + Math.min(speed / 18, 1) * 1.25) * (drifting ? 2.05 : 1);
    if (!this.activeRail) this.heading -= input.steer * turnPower * dt * (this.airborne ? .42 : 1);

    const forward = new THREE.Vector2(Math.sin(this.heading), Math.cos(this.heading));
    const acceleration = input.throttle >= 0 ? 24 : 12;
    this.velocity.addScaledVector(forward, input.throttle * acceleration * dt);
    if (canBoost) {
      this.velocity.addScaledVector(forward, 44 * dt);
      this.boost = Math.max(0, this.boost - dt * .22);
    } else {
      this.boost = Math.min(1, this.boost + dt * (drifting ? .11 : .035));
    }

    const maxSpeed = canBoost ? 48 : 34;
    if (this.velocity.length() > maxSpeed) this.velocity.setLength(maxSpeed);
    const grip = drifting ? .55 : this.airborne ? 1.1 : 5.5;
    const projected = forward.clone().multiplyScalar(this.velocity.dot(forward));
    this.velocity.lerp(projected, Math.min(1, grip * dt));
    this.velocity.multiplyScalar(Math.pow(input.throttle === 0 ? .978 : .994, dt * 60));

    const planarSpeed = this.velocity.length();
    if (!this.airborne && !this.activeRail && this.rampCooldown <= 0 && planarSpeed > 13) {
      const position = new THREE.Vector2(this.group.position.x, this.group.position.z);
      const travel = this.velocity.clone().normalize();
      const ramp = ramps.find((candidate) => {
        const offset = position.clone().sub(candidate.center);
        const along = offset.dot(candidate.direction);
        const across = Math.abs(offset.x * candidate.direction.y - offset.y * candidate.direction.x);
        return along > -candidate.halfLength * .12 && along < candidate.halfLength && across < candidate.halfWidth && travel.dot(candidate.direction) > .52;
      });
      if (ramp) {
        this.airborne = true;
        this.airTime = 0;
        this.grindTime = 0;
        this.verticalVelocity = 12.5 + Math.min(9, (planarSpeed - 13) * .3);
        this.group.position.y = Math.max(this.group.position.y, .76);
        this.rampCooldown = 1.1;
        jumped = true;
      }
    }

    let collision = 0;
    let collisionKind: Collider["kind"] | null = null;
    const boatBoxAt = (x: number, z: number) => new THREE.Box3(
      new THREE.Vector3(x-1.15,this.group.position.y-.25,z-1.45),
      new THREE.Vector3(x+1.15,this.group.position.y+1.7,z+1.45),
    );
    const collisionAt = (x: number, z: number) => {
      const boatBox = boatBoxAt(x, z);
      return colliders.find((collider) => collider.enabled && boatBox.intersectsBox(collider.box)) ?? null;
    };
    if (this.activeRail) {
      const rail = this.activeRail;
      const railForward = rail.direction.clone().multiplyScalar(this.grindDirection);
      const railSpeed = Math.max(10, Math.abs(this.velocity.dot(rail.direction)));
      this.velocity.copy(railForward).multiplyScalar(railSpeed);
      this.heading = Math.atan2(railForward.x, railForward.y);
      this.group.position.x += this.velocity.x * dt;
      this.group.position.z += this.velocity.y * dt;
      this.group.position.y = rail.rideHeight;
      this.grindTime += dt;
      const fromStart = new THREE.Vector2(this.group.position.x, this.group.position.z).sub(rail.start);
      const progress = fromStart.dot(rail.direction);
      const jumpedOff = input.drift && Math.abs(input.steer) > .72 && this.grindTime > .25;
      if (progress < .15 || progress > rail.length - .15 || jumpedOff) {
        this.activeRail = null;
        this.airborne = true;
        this.verticalVelocity = jumpedOff ? 5.8 : 4.5;
        this.heading -= input.steer * .18;
        grindEnded = true;
      }
    } else {
      const intendedX = this.group.position.x + this.velocity.x * dt;
      const intendedZ = this.group.position.z + this.velocity.y * dt;
      // Resolve each axis independently. A blocked component is absorbed while the
      // other keeps moving, so the boat scrapes and slides along Venetian banks.
      this.group.position.x = intendedX;
      const xCollision = collisionAt(this.group.position.x, previous.z);
      if (xCollision) {
        collision = Math.abs(this.velocity.x);
        this.group.position.x = previous.x;
        this.velocity.x *= .08;
        collisionKind = xCollision.kind;
      }

      this.group.position.z = intendedZ;
      const zCollision = collisionAt(this.group.position.x, this.group.position.z);
      if (zCollision) {
        collision = Math.max(collision, Math.abs(this.velocity.y));
        this.group.position.z = previous.z;
        this.velocity.y *= .08;
        collisionKind ??= zCollision.kind;
      }
      if (collisionKind === "building" && this.airborne) {
        this.velocity.multiplyScalar(.46);
        this.verticalVelocity = Math.min(this.verticalVelocity, -2.8);
      }
    }

    if (this.airborne && !this.activeRail) {
      const previousY = this.group.position.y;
      this.group.position.y += this.verticalVelocity * dt;
      this.verticalVelocity -= 18.5 * dt;
      this.airTime += dt;
      if (this.verticalVelocity <= 0) {
        const position = new THREE.Vector2(this.group.position.x, this.group.position.z);
        const travel = this.velocity.lengthSq() > .01 ? this.velocity.clone().normalize() : new THREE.Vector2(0, 1);
        const rail = grindRails.find((candidate) => {
          const offset = position.clone().sub(candidate.start);
          const progress = offset.dot(candidate.direction);
          const closest = candidate.start.clone().addScaledVector(candidate.direction, THREE.MathUtils.clamp(progress, 0, candidate.length));
          const lateral = closest.distanceTo(position);
          return progress > 0 && progress < candidate.length && lateral < 1.75 && previousY >= candidate.rideHeight - .12 && this.group.position.y <= candidate.rideHeight + 1.25 && Math.abs(travel.dot(candidate.direction)) > .58;
        });
        if (rail) {
          const offset = position.clone().sub(rail.start);
          const progress = THREE.MathUtils.clamp(offset.dot(rail.direction), .2, rail.length - .2);
          const snapped = rail.start.clone().addScaledVector(rail.direction, progress);
          this.group.position.set(snapped.x, rail.rideHeight, snapped.y);
          this.grindDirection = travel.dot(rail.direction) >= 0 ? 1 : -1;
          this.activeRail = rail;
          this.verticalVelocity = 0;
          this.grindTime = 0;
          this.airborne = false;
          grindStarted = true;
        }
      }
      if (!this.activeRail && this.group.position.y <= .47) {
        this.group.position.y = .47;
        landingClean = collision < 4 && this.velocity.length() > 6;
        this.verticalVelocity = 0;
        this.airborne = false;
        landed = true;
      }
    } else if (!this.activeRail) {
      this.group.position.y = .47 + Math.sin(performance.now()*.006) * .035;
    }

    const grounded = !this.airborne && !this.activeRail && this.group.position.y < .62;
    if (grounded) {
      const currentBox = boatBoxAt(this.group.position.x, this.group.position.z);
      const embeddedInShore = colliders.some((collider) =>
        collider.enabled && (collider.kind === "land" || collider.kind === "building") && currentBox.intersectsBox(collider.box)
      );
      if (embeddedInShore) {
        this.shoreStuckTime += dt;
        const manualRescue = input.drift && input.boost;
        if (this.rescueCooldown <= 0 && (manualRescue || this.shoreStuckTime > .55)) {
          const trappedPosition = this.group.position.clone();
          const rescuePosition = this.nearestWaterPosition(trappedPosition, colliders);
          const exitDirection = new THREE.Vector2(rescuePosition.x - trappedPosition.x, rescuePosition.z - trappedPosition.z);
          this.group.position.copy(rescuePosition);
          this.group.position.y = .47;
          if (exitDirection.lengthSq() > .01) this.heading = Math.atan2(exitDirection.x, exitDirection.y);
          else this.heading = this.lastSafeHeading;
          this.velocity.set(0, 0);
          this.verticalVelocity = 0;
          this.group.rotation.set(0, this.heading, 0);
          collision = 0;
          collisionKind = null;
          this.shoreStuckTime = 0;
          this.rescueCooldown = 1.2;
          this.lastSafeWater.copy(rescuePosition);
          this.lastSafeHeading = this.heading;
          rescued = true;
        }
      } else {
        this.shoreStuckTime = 0;
        if (this.rescueCooldown <= 0 && collision < .1) {
          this.lastSafeWater.copy(this.group.position).setY(.47);
          this.lastSafeHeading = this.heading;
        }
      }
    }

    this.group.rotation.y = this.heading;
    const rollTarget = this.activeRail ? this.grindDirection * .42 : this.airborne ? input.steer * -.2 : input.steer * (drifting ? -.34 : -.14) * Math.min(speed/8,1);
    const pitchTarget = this.airborne ? THREE.MathUtils.clamp(-this.verticalVelocity * .022, -.28, .24) : this.activeRail ? .04 : canBoost ? -.055 : .015;
    this.group.rotation.z = THREE.MathUtils.lerp(this.group.rotation.z, rollTarget, Math.min(1, dt*(this.activeRail ? 12 : drifting ? 9 : 5)));
    this.group.rotation.x = THREE.MathUtils.lerp(this.group.rotation.x, pitchTarget, Math.min(1, dt*5));
    this.wake.forEach((wake,index) => {
      wake.visible = speed > 2 && !this.airborne && !this.activeRail;
      wake.scale.x = .8 + speed/13;
      wake.scale.y = 1 + speed/34;
      wake.rotation.z = THREE.MathUtils.lerp(wake.rotation.z, drifting ? -input.steer * .5 : 0, dt * 8);
      (wake.material as THREE.MeshBasicMaterial).opacity = Math.min(.7, speed/34) * (1-index/12);
    });
    this.driftSpray.forEach((spray,index) => {
      spray.visible = drifting;
      spray.rotation.z = (index === 0 ? -.18 : .18) - input.steer * .5;
      spray.scale.set(1 + speed/20, 1 + speed/28, 1);
      (spray.material as THREE.MeshBasicMaterial).opacity = .45 + Math.min(.4, speed/45);
    });
    this.sparks.forEach((spark, index) => {
      spark.visible = Boolean(this.activeRail);
      if (!this.activeRail) return;
      const phase = performance.now() * .028 + index * 1.7;
      spark.position.set(Math.sin(phase) * .65, .18 + (index % 3) * .08, -1.2 - (index % 4) * .42);
      spark.rotation.set(Math.sin(phase) * .6, this.heading, Math.cos(phase * .7));
      spark.scale.setScalar(.55 + Math.abs(Math.sin(phase * 1.3)) * 1.1);
    });
    this.shadow.position.set(this.group.position.x, .065, this.group.position.z);
    const height = Math.max(0, this.group.position.y - .47);
    const shadowMaterial = this.shadow.material as THREE.MeshBasicMaterial;
    shadowMaterial.opacity = THREE.MathUtils.clamp(.27 - height * .035, .06, .27);
    this.shadow.scale.setScalar(1 + height * .075);
    return {
      speed: this.velocity.length(), drifting, boosting: canBoost, boost: this.boost, collision, collisionKind,
      jumped, airborne: this.airborne, landed, landingClean, airTime: this.airTime,
      grinding: Boolean(this.activeRail), grindStarted, grindEnded, grindTime: this.grindTime,
      grindKind: this.activeRail?.kind ?? null,
      rescued,
    };
  }
}
