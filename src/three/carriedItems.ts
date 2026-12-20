import * as THREE from 'three';
import type { CarriedItemId } from '../game/types';
import { createToonMaterial } from './toonMaterials';

export interface BuiltCarriedItem {
  group: THREE.Group;
  pointLight: THREE.PointLight | null;
  emissiveMat: THREE.MeshToonMaterial | null;
  spinGroup: THREE.Group | null;
  canopyMesh: THREE.Mesh | null;
}

/**
 * Builds crisp stylized 3D props held in the player's right hand (visible in 1st, 2nd & 3rd POV).
 */
export function buildCarriedItemMesh(itemId: CarriedItemId): BuiltCarriedItem {
  const group = new THREE.Group();
  let pointLight: THREE.PointLight | null = null;
  let emissiveMat: THREE.MeshToonMaterial | null = null;
  let spinGroup: THREE.Group | null = null;
  let canopyMesh: THREE.Mesh | null = null;

  switch (itemId) {
    case 'bubble_tea': {
      // Cup
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.052, 0.19, 12),
        createToonMaterial(0x7dd3fc),
      );
      cup.position.set(0, 0.08, 0.03);
      // Lid
      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.074, 0.074, 0.025, 12),
        createToonMaterial(0x0284c7),
      );
      lid.position.set(0, 0.18, 0.03);
      // Boba pearls
      const pearlMat = createToonMaterial(0x1e293b);
      for (let i = 0; i < 4; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 6), pearlMat);
        p.position.set(Math.cos(i * 1.6) * 0.028, 0.015, 0.03 + Math.sin(i * 1.6) * 0.028);
        group.add(p);
      }
      // Straw
      const straw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.01, 0.16, 8),
        createToonMaterial(0xf43f5e),
      );
      straw.position.set(0.015, 0.24, 0.03);
      straw.rotation.z = -0.18;
      group.add(cup, lid, straw);
      break;
    }
    case 'mango_lassi': {
      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.05, 0.2, 12),
        createToonMaterial(0xfacc15),
      );
      glass.position.set(0, 0.08, 0.03);
      const foam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072, 0.068, 0.03, 12),
        createToonMaterial(0xfef9c3),
      );
      foam.position.set(0, 0.185, 0.03);
      const straw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.009, 0.009, 0.14, 8),
        createToonMaterial(0x16a34a),
      );
      straw.position.set(-0.01, 0.23, 0.03);
      straw.rotation.z = 0.2;
      group.add(glass, foam, straw);
      break;
    }
    case 'biryani_box': {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.08, 0.19),
        createToonMaterial(0xf97316),
      );
      box.position.set(0, 0.04, 0.06);
      const rice = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.03, 0.15),
        createToonMaterial(0xfef08a),
      );
      rice.position.set(0, 0.085, 0.06);
      const saffron = new THREE.Mesh(
        new THREE.SphereGeometry(0.035, 8, 6),
        createToonMaterial(0xdc2626),
      );
      saffron.position.set(0.02, 0.105, 0.06);
      group.add(box, rice, saffron);
      break;
    }
    case 'matcha_mochi': {
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.009, 0.009, 0.28, 8),
        createToonMaterial(0x78350f),
      );
      stick.position.set(0, 0.11, 0.03);
      const colors = [0x4ade80, 0xfef9c3, 0xf472b6];
      colors.forEach((col, i) => {
        const ball = new THREE.Mesh(
          new THREE.SphereGeometry(0.042, 10, 8),
          createToonMaterial(col),
        );
        ball.position.set(0, 0.12 + i * 0.072, 0.03);
        group.add(ball);
      });
      group.add(stick);
      break;
    }
    case 'lantern': {
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, 0.18, 8),
        createToonMaterial(0x475569),
      );
      handle.position.set(0, 0.1, 0.08);
      handle.rotation.x = 0.6;
      emissiveMat = createToonMaterial(0xfef08a, {
        emissive: 0xf59e0b,
        emissiveIntensity: 0.95,
      });
      const paper = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), emissiveMat);
      paper.scale.set(0.95, 1.25, 0.95);
      paper.position.set(0, -0.05, 0.14);
      const capTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.07, 0.035, 12),
        createToonMaterial(0x78350f),
      );
      capTop.position.set(0, 0.09, 0.14);
      const capBot = capTop.clone();
      capBot.position.set(0, -0.19, 0.14);
      pointLight = new THREE.PointLight(0xfde047, 2.2, 12);
      pointLight.position.set(0, -0.05, 0.18);
      group.add(handle, paper, capTop, capBot, pointLight);
      break;
    }
    case 'umbrella': {
      spinGroup = new THREE.Group();
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.72, 8),
        createToonMaterial(0x1e293b),
      );
      shaft.position.set(0, 0.34, 0.04);
      canopyMesh = new THREE.Mesh(
        new THREE.ConeGeometry(0.46, 0.22, 12),
        createToonMaterial(0x0284c7),
      );
      canopyMesh.position.set(0, 0.64, 0.04);
      const finial = new THREE.Mesh(
        new THREE.SphereGeometry(0.028, 8, 6),
        createToonMaterial(0xfbbf24),
      );
      finial.position.set(0, 0.76, 0.04);
      spinGroup.add(shaft, canopyMesh, finial);
      group.add(spinGroup);
      break;
    }
    case 'camera': {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.14, 0.11),
        createToonMaterial(0x1e293b),
      );
      body.position.set(0, 0.05, 0.06);
      const lens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.052, 0.07, 14),
        createToonMaterial(0x38bdf8),
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 0.05, 0.13);
      emissiveMat = createToonMaterial(0xffffff, {
        emissive: 0xe0f2fe,
        emissiveIntensity: 0.25,
      });
      const flash = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.02), emissiveMat);
      flash.position.set(0.07, 0.1, 0.115);
      pointLight = new THREE.PointLight(0xffffff, 0, 10);
      pointLight.position.set(0, 0.1, 0.25);
      group.add(body, lens, flash, pointLight);
      break;
    }
    case 'football': {
      spinGroup = new THREE.Group();
      const ball = new THREE.Mesh(
        new THREE.IcosahedronGeometry(0.145, 1),
        createToonMaterial(0xf8fafc),
      );
      const patchMat = createToonMaterial(0x0f172a);
      const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.015, 6, 12), patchMat);
      const stripe2 = stripe.clone();
      stripe2.rotation.y = Math.PI / 2;
      spinGroup.add(ball, stripe, stripe2);
      spinGroup.position.set(0, 0.02, 0.1);
      group.add(spinGroup);
      break;
    }
    case 'guitar': {
      const guitar = new THREE.Group();
      const bodyLower = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.06, 14),
        createToonMaterial(0xd97706),
      );
      bodyLower.rotation.x = Math.PI / 2;
      const bodyUpper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.06, 14),
        createToonMaterial(0xb45309),
      );
      bodyUpper.rotation.x = Math.PI / 2;
      bodyUpper.position.set(0, 0.15, 0);
      const hole = new THREE.Mesh(
        new THREE.CircleGeometry(0.05, 12),
        createToonMaterial(0x1e293b),
      );
      hole.position.set(0, 0.06, 0.033);
      const neck = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.36, 0.03),
        createToonMaterial(0x78350f),
      );
      neck.position.set(0, 0.38, 0);
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.07, 0.1, 0.035),
        createToonMaterial(0x451a03),
      );
      head.position.set(0, 0.59, 0);
      guitar.add(bodyLower, bodyUpper, hole, neck, head);
      guitar.position.set(-0.08, 0.08, 0.14);
      guitar.rotation.set(0.2, 0.3, -0.65);
      group.add(guitar);
      break;
    }
    case 'kfc_bucket': {
      // Red & white striped KFC chicken bucket
      const bucket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.075, 0.18, 14),
        createToonMaterial(0xef4444),
      );
      bucket.position.set(0, 0.09, 0.05);
      const rim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.105, 0.02, 14),
        createToonMaterial(0xf8fafc),
      );
      rim.position.set(0, 0.18, 0.05);
      // Fried chicken pieces
      const drumMat = createToonMaterial(0xd97706);
      for (let i = 0; i < 3; i++) {
        const piece = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), drumMat);
        piece.scale.set(1, 1.4, 0.9);
        const ang = (i / 3) * Math.PI * 2;
        piece.position.set(Math.cos(ang) * 0.045, 0.2, 0.05 + Math.sin(ang) * 0.045);
        group.add(piece);
      }
      group.add(bucket, rim);
      break;
    }
    case 'fruit_basket': {
      // BigC tropical fruit basket
      const basket = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.08, 0.1, 12),
        createToonMaterial(0xb45309),
      );
      basket.position.set(0, 0.05, 0.05);
      const mango = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), createToonMaterial(0xfacc15));
      mango.scale.set(1.3, 0.9, 0.9);
      mango.position.set(0.03, 0.11, 0.06);
      const apple = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), createToonMaterial(0xef4444));
      apple.position.set(-0.04, 0.11, 0.04);
      const grapeMat = createToonMaterial(0x8b5cf6);
      for (let i = 0; i < 4; i++) {
        const grape = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), grapeMat);
        grape.position.set(Math.cos(i) * 0.028, 0.13, 0.05 + Math.sin(i) * 0.028);
        group.add(grape);
      }
      group.add(basket, mango, apple);
      break;
    }
    case 'gold_bar': {
      // Krungsri pure gold bullion bar
      emissiveMat = createToonMaterial(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 0.65 });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.09), emissiveMat);
      bar.position.set(0, 0.04, 0.06);
      pointLight = new THREE.PointLight(0xfef08a, 1.8, 6);
      pointLight.position.set(0, 0.08, 0.1);
      group.add(bar, pointLight);
      break;
    }
    case 'notebook_pen': {
      // Muji recycled kraft notebook & gel pen
      const book = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.03), createToonMaterial(0xd4d4d8));
      book.position.set(0, 0.1, 0.05);
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.225, 0.008), createToonMaterial(0xa8a29e));
      cover.position.set(0, 0.1, 0.068);
      const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.18, 8), createToonMaterial(0x0f172a));
      pen.position.set(0.11, 0.1, 0.06);
      group.add(book, cover, pen);
      break;
    }
    case 'iced_matcha': {
      // Cafe Amazon iced matcha latte
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.048, 0.18, 12), createToonMaterial(0x22c55e));
      cup.position.set(0, 0.08, 0.04);
      const cream = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.065, 0.03, 12), createToonMaterial(0xfef9c3));
      cream.position.set(0, 0.175, 0.04);
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), createToonMaterial(0x15803d));
      straw.position.set(0.01, 0.22, 0.04);
      straw.rotation.z = -0.15;
      group.add(cup, cream, straw);
      break;
    }
    case 'fuchka_plate': {
      // Fuchkawala spicy crispy puchka plate
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.02, 14), createToonMaterial(0x15803d));
      plate.position.set(0, 0.02, 0.06);
      const shellMat = createToonMaterial(0xf59e0b);
      for (let i = 0; i < 5; i++) {
        const shell = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), shellMat);
        const ang = (i / 5) * Math.PI * 2;
        shell.position.set(Math.cos(ang) * 0.06, 0.045, 0.06 + Math.sin(ang) * 0.06);
        group.add(shell);
      }
      const tokCup = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.03, 8), createToonMaterial(0x78350f));
      tokCup.position.set(0, 0.035, 0.06);
      group.add(plate, tokCup);
      break;
    }
    case 'popcorn_cup': {
      // Star Cineplex jumbo buttery popcorn tub (striped red/white bucket + overflowing puffs)
      const tub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.095, 0.068, 0.17, 14),
        createToonMaterial(0xe11d48),
      );
      tub.position.set(0, 0.08, 0.05);
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.089, 0.077, 0.045, 14),
        createToonMaterial(0xf8fafc),
      );
      band.position.set(0, 0.09, 0.05);
      const cornMat = createToonMaterial(0xfef08a);
      const butterMat = createToonMaterial(0xfacc15);
      for (let i = 0; i < 7; i++) {
        const kernel = new THREE.Mesh(
          new THREE.SphereGeometry(0.025, 8, 6),
          i % 2 === 0 ? cornMat : butterMat,
        );
        const ang = (i / 7) * Math.PI * 2;
        kernel.position.set(
          Math.cos(ang) * 0.042,
          0.175 + (i % 3) * 0.014,
          0.05 + Math.sin(ang) * 0.042,
        );
        group.add(kernel);
      }
      const peak = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), cornMat);
      peak.position.set(0, 0.215, 0.05);
      group.add(tub, band, peak);
      break;
    }
    case 'chicken_pop': {
      // Crispy golden popcorn chicken cup from Star Cineplex
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.062, 0.16, 12),
        createToonMaterial(0xf59e0b),
      );
      cup.position.set(0, 0.075, 0.05);
      const cuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.092, 0.088, 0.026, 12),
        createToonMaterial(0xb91c1c),
      );
      cuff.position.set(0, 0.15, 0.05);
      const biteMat = createToonMaterial(0xd97706);
      const crispMat = createToonMaterial(0xb45309);
      for (let i = 0; i < 6; i++) {
        const bite = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.027, 0),
          i % 2 === 0 ? biteMat : crispMat,
        );
        const ang = (i / 6) * Math.PI * 2;
        bite.position.set(
          Math.cos(ang) * 0.036,
          0.175 + (i % 2) * 0.018,
          0.05 + Math.sin(ang) * 0.036,
        );
        group.add(bite);
      }
      const skewer = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005, 0.005, 0.12, 6),
        createToonMaterial(0xfef3c7),
      );
      skewer.position.set(0.03, 0.22, 0.05);
      skewer.rotation.z = -0.35;
      group.add(cup, cuff, skewer);
      break;
    }
    case 'fanta_soda': {
      // Chilled fizzy Fanta Orange cup with ice dome lid & striped straw
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.05, 0.19, 14),
        createToonMaterial(0xf97316),
      );
      cup.position.set(0, 0.085, 0.04);
      const label = new THREE.Mesh(
        new THREE.CylinderGeometry(0.064, 0.058, 0.06, 14),
        createToonMaterial(0x1d4ed8),
      );
      label.position.set(0, 0.095, 0.04);
      const lid = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072, 0.07, 0.022, 14),
        createToonMaterial(0xfef3c7),
      );
      lid.position.set(0, 0.185, 0.04);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.064, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        createToonMaterial(0xffedd5),
      );
      dome.position.set(0, 0.192, 0.04);
      const straw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.009, 0.009, 0.16, 8),
        createToonMaterial(0x16a34a),
      );
      straw.position.set(0.012, 0.26, 0.04);
      straw.rotation.z = -0.18;
      group.add(cup, label, lid, dome, straw);
      break;
    }
    case 'croissant_plate': {
      // Fresh flaky golden croissant
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.02, 12), createToonMaterial(0xf8fafc));
      plate.position.set(0, 0.02, 0.05);
      const pastry = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.025, 8, 12, Math.PI * 0.9), createToonMaterial(0xd97706));
      pastry.position.set(0, 0.045, 0.05);
      group.add(plate, pastry);
      break;
    }
    case 'first_aid': {
      // Medical first aid kit
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.08), createToonMaterial(0xf8fafc));
      box.position.set(0, 0.06, 0.05);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.024, 0.01), createToonMaterial(0xef4444));
      crossH.position.set(0, 0.06, 0.095);
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.08, 0.01), createToonMaterial(0xef4444));
      crossV.position.set(0, 0.06, 0.095);
      group.add(box, crossH, crossV);
      break;
    }
    case 'attar_bottle': {
      // Baitul Noor traditional attar fragrance
      emissiveMat = createToonMaterial(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.5 });
      const vial = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.12, 8), emissiveMat);
      vial.position.set(0, 0.06, 0.05);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), createToonMaterial(0xf59e0b));
      dome.position.set(0, 0.13, 0.05);
      group.add(vial, dome);
      break;
    }
    case 'none':
    default:
      break;
  }

  return { group, pointLight, emissiveMat, spinGroup, canopyMesh };
}
