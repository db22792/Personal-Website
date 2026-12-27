import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';

export interface CoastalVfx {
  group: THREE.Group;
  emitSkidmark(
    leftPos: THREE.Vector3,
    rightPos: THREE.Vector3,
    forward: THREE.Vector3,
    up: THREE.Vector3,
    intensity: number
  ): void;
  emitSmoke(
    pos: THREE.Vector3,
    carVel: THREE.Vector3,
    intensity: number,
    enabled: boolean
  ): void;
  emitSparks(pos: THREE.Vector3, normal: THREE.Vector3, count: number): void;
  update(dt: number, camera: THREE.Camera, smokeEnabled: boolean): void;
  reset(): void;
}

interface SmokeParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  life: number;
  scale0: number;
  scale1: number;
  rot: number;
}

interface SparkParticle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  age: number;
  life: number;
}

export function createCoastalVfx(textures: ProceduralTextureSet): CoastalVfx {
  const group = new THREE.Group();

  // 1. Persistent Fading Tire Skidmarks (InstancedMesh ring buffer of dark rubber patches)
  const maxSkids = 360;
  const skidGeo = new THREE.PlaneGeometry(0.34, 1.05);
  skidGeo.rotateX(-Math.PI / 2);
  const skidMat = new THREE.MeshBasicMaterial({
    color: 0x111216,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const skidInst = new THREE.InstancedMesh(skidGeo, skidMat, maxSkids);
  skidInst.frustumCulled = false;
  let skidCursor = 0;
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < maxSkids; i++) skidInst.setMatrixAt(i, zeroMat);
  skidInst.instanceMatrix.needsUpdate = true;
  group.add(skidInst);

  // 2. Upgrade #8: Volumetric Tire Smoke (Instanced soft billboard puffs)
  const maxSmoke = 140;
  const smokeGeo = new THREE.PlaneGeometry(1, 1);
  const smokeMat = new THREE.MeshBasicMaterial({
    map: textures.smokeSprite,
    color: 0xf4eee6,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const smokeInst = new THREE.InstancedMesh(smokeGeo, smokeMat, maxSmoke);
  smokeInst.frustumCulled = false;
  const smokePool: SmokeParticle[] = Array.from({ length: maxSmoke }, () => ({
    active: false,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    age: 0,
    life: 1,
    scale0: 0.6,
    scale1: 2.8,
    rot: 0,
  }));
  let smokeCursor = 0;
  for (let i = 0; i < maxSmoke; i++) smokeInst.setMatrixAt(i, zeroMat);
  smokeInst.instanceMatrix.needsUpdate = true;
  group.add(smokeInst);

  // 3. Guardrail Metallic Spark Bursts (Instanced additive glowing sparks)
  const maxSparks = 80;
  const sparkGeo = new THREE.PlaneGeometry(0.15, 0.15);
  const sparkMat = new THREE.MeshBasicMaterial({
    map: textures.sparkSprite,
    color: 0xffcc55,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkInst = new THREE.InstancedMesh(sparkGeo, sparkMat, maxSparks);
  sparkInst.frustumCulled = false;
  const sparkPool: SparkParticle[] = Array.from({ length: maxSparks }, () => ({
    active: false,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    age: 0,
    life: 0.4,
  }));
  let sparkCursor = 0;
  for (let i = 0; i < maxSparks; i++) sparkInst.setMatrixAt(i, zeroMat);
  sparkInst.instanceMatrix.needsUpdate = true;
  group.add(sparkInst);

  const dummy = new THREE.Object3D();
  const lookM = new THREE.Matrix4();
  const targetTmp = new THREE.Vector3();
  const windVec = new THREE.Vector3(2.8, 0.9, 1.4); // Coastal sea breeze

  return {
    group,
    emitSkidmark(leftPos, rightPos, forward, up, intensity) {
      if (intensity < 0.12) return;
      const pairs = [leftPos, rightPos];
      for (const p of pairs) {
        dummy.position.copy(p).addScaledVector(up, 0.045);
        targetTmp.copy(dummy.position).add(forward);
        lookM.lookAt(targetTmp, dummy.position, up);
        dummy.quaternion.setFromRotationMatrix(lookM);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        skidInst.setMatrixAt(skidCursor, dummy.matrix);
        skidCursor = (skidCursor + 1) % maxSkids;
      }
      skidInst.instanceMatrix.needsUpdate = true;
    },

    emitSmoke(pos, carVel, intensity, enabled) {
      if (!enabled || intensity < 0.15) return;
      const p = smokePool[smokeCursor];
      smokeCursor = (smokeCursor + 1) % maxSmoke;
      p.active = true;
      p.pos.copy(pos);
      p.pos.y += 0.25;
      p.vel.copy(carVel).multiplyScalar(0.16);
      p.vel.x += (Math.random() - 0.5) * 1.4;
      p.vel.y += 0.8 + Math.random() * 0.9;
      p.vel.z += (Math.random() - 0.5) * 1.4;
      p.age = 0;
      p.life = 0.75 + Math.random() * 0.55;
      p.scale0 = 0.55 + intensity * 0.4;
      p.scale1 = 2.4 + intensity * 1.8;
      p.rot = Math.random() * Math.PI * 2;
    },

    emitSparks(pos, normal, count) {
      for (let i = 0; i < count; i++) {
        const sp = sparkPool[sparkCursor];
        sparkCursor = (sparkCursor + 1) % maxSparks;
        sp.active = true;
        sp.pos.copy(pos);
        sp.vel.set(
          normal.x * (3 + Math.random() * 5) + (Math.random() - 0.5) * 6,
          2.5 + Math.random() * 5.5,
          normal.z * (3 + Math.random() * 5) + (Math.random() - 0.5) * 6
        );
        sp.age = 0;
        sp.life = 0.25 + Math.random() * 0.35;
      }
    },

    update(dt, camera, smokeEnabled) {
      // Update Volumetric Smoke billboards
      smokeInst.visible = smokeEnabled;
      if (smokeEnabled) {
        for (let i = 0; i < maxSmoke; i++) {
          const p = smokePool[i];
          if (!p.active) {
            smokeInst.setMatrixAt(i, zeroMat);
            continue;
          }
          p.age += dt;
          if (p.age >= p.life) {
            p.active = false;
            smokeInst.setMatrixAt(i, zeroMat);
            continue;
          }
          const t = p.age / p.life;
          p.vel.lerp(windVec, dt * 1.2);
          p.pos.addScaledVector(p.vel, dt);
          const sc = THREE.MathUtils.lerp(p.scale0, p.scale1, t) * (1 - t * 0.25);
          dummy.position.copy(p.pos);
          dummy.quaternion.copy(camera.quaternion);
          dummy.rotateZ(p.rot + t * 0.8);
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          smokeInst.setMatrixAt(i, dummy.matrix);
        }
        smokeInst.instanceMatrix.needsUpdate = true;
      }

      // Update Sparks
      for (let i = 0; i < maxSparks; i++) {
        const sp = sparkPool[i];
        if (!sp.active) {
          sparkInst.setMatrixAt(i, zeroMat);
          continue;
        }
        sp.age += dt;
        if (sp.age >= sp.life) {
          sp.active = false;
          sparkInst.setMatrixAt(i, zeroMat);
          continue;
        }
        sp.vel.y -= 18 * dt;
        sp.pos.addScaledVector(sp.vel, dt);
        const sc = 1.0 - sp.age / sp.life;
        dummy.position.copy(sp.pos);
        dummy.quaternion.copy(camera.quaternion);
        dummy.scale.set(sc * 0.95, sc * 0.95, sc);
        dummy.updateMatrix();
        sparkInst.setMatrixAt(i, dummy.matrix);
      }
      sparkInst.instanceMatrix.needsUpdate = true;
    },

    reset() {
      for (let i = 0; i < maxSkids; i++) skidInst.setMatrixAt(i, zeroMat);
      skidInst.instanceMatrix.needsUpdate = true;
      for (const p of smokePool) p.active = false;
      for (const s of sparkPool) s.active = false;
    },
  };
}
