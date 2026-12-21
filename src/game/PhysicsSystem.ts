import * as CANNON from 'cannon-es';

export class PhysicsSystem {
  public world: CANNON.World;
  public playerBody: CANNON.Body;
  public testCarBody: CANNON.Body | null = null;
  private doorBody: CANNON.Body | null = null;
  private bayDoorBodies: { body: CANNON.Body; x: number }[] = [];
  private bayPillarBodies: { body: CANNON.Body; x: number }[] = [];
  private expandedWallBodies: CANNON.Body[] = [];
  private eqShopBody: CANNON.Body | null = null;
  private bayBackBodies: CANNON.Body[] = [];
  private liftPostBodies: { body: CANNON.Body; x: number; z: number; tier: number }[] = [];
  private extPropBodies: { body: CANNON.Body; x: number; y: number; z: number; tier: number }[] = [];
  private currentLiftCount = 1;
  private currentDoorOpen = true;

  constructor() {
    this.world = new CANNON.World();
    this.world.gravity.set(0, -9.82, 0);
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.defaultContactMaterial.friction = 0.35;
    this.world.defaultContactMaterial.restitution = 0.05;

    // Dedicated zero-friction materials for silky, zero-drag player walking & wall sliding
    const staticMat = new CANNON.Material('static');
    const playerMat = new CANNON.Material('player');
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(staticMat, playerMat, {
        friction: 0.0,
        restitution: 0.0,
      })
    );

    // Ground plane
    const ground = new CANNON.Body({
      type: CANNON.Body.STATIC,
      shape: new CANNON.Plane(),
      material: staticMat,
    });
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(ground);

    // Player collision body (zero linearDamping & friction so nothing ever slows walking!)
    this.playerBody = new CANNON.Body({
      mass: 75,
      position: new CANNON.Vec3(0, 1.0, 5.5),
      fixedRotation: true,
      linearDamping: 0.0,
      material: playerMat,
      shape: new CANNON.Box(new CANNON.Vec3(0.30, 0.9, 0.30)),
    });
    this.world.addBody(this.playerBody);

    this.buildStaticColliders(staticMat);
  }

  private addStaticBox(
    x: number,
    y: number,
    z: number,
    hx: number,
    hy: number,
    hz: number,
    material?: CANNON.Material
  ): CANNON.Body {
    const body = new CANNON.Body({
      type: CANNON.Body.STATIC,
      position: new CANNON.Vec3(x, y, z),
      shape: new CANNON.Box(new CANNON.Vec3(hx, hy, hz)),
      material,
    });
    this.world.addBody(body);
    return body;
  }

  private buildStaticColliders(staticMat?: CANNON.Material) {
    // Garage back wall (z = -8)
    this.addStaticBox(0, 2.5, -8, 8.2, 2.5, 0.25, staticMat);
    // Garage left wall (x = -8)
    this.addStaticBox(-8, 2.5, -1, 0.25, 2.5, 7.2, staticMat);
    // Garage right wall (x = +8)
    this.expandedWallBodies.push(this.addStaticBox(8, 2.5, -1, 0.25, 2.5, 7.2, staticMat));

    // Front wall segments leaving large door gap (-3.4 to +3.4)
    this.addStaticBox(-5.7, 2.5, 6, 2.3, 2.5, 0.25, staticMat);
    this.addStaticBox(5.7, 2.5, 6, 2.3, 2.5, 0.25, staticMat);

    // Garage roll-up door collider (moved up when open)
    this.doorBody = this.addStaticBox(0, 1.9, 6, 3.4, 1.9, 0.16, staticMat);

    // Tight interior prop colliders matching exact visual footprints (no invisible padding)
    this.addStaticBox(6.9, 0.5, -2.4, 0.52, 0.5, 1.55, staticMat);
    this.addStaticBox(5.4, 1.1, -6.9, 1.08, 1.1, 0.34, staticMat);
    this.addStaticBox(-4.3, 0.85, -3.5, 0.36, 0.85, 0.36, staticMat);
    this.addStaticBox(6.8, 0.7, -4.5, 0.36, 0.7, 0.36, staticMat);
    // Red rolling tool cart in Bay #1
    this.addStaticBox(-3.1, 0.55, 1.6, 0.48, 0.55, 0.28, staticMat);
    // Oil drums beside left roll-up door
    this.addStaticBox(-7.1, 0.44, 3.2, 0.28, 0.44, 0.28, staticMat);
    this.addStaticBox(-7.1, 0.44, 2.52, 0.28, 0.44, 0.28, staticMat);
    // Wooden mezzanine support posts
    [-7.4, -3.0, 1.4].forEach((pz) => {
      this.addStaticBox(3.95, 1.5, pz, 0.14, 1.5, 0.14, staticMat);
    });

    // Solid steel columns & control boxes for ALL 5 hydraulic two-post lifts
    // (Leaves wide open corridor in the middle between the two posts!)
    [0, 11.1, 17.3, 23.5, 29.7].forEach((lx, idx) => {
      const tier = idx + 1;
      const y = tier === 1 ? 1.9 : -10;
      // Left post + bolted base + pump/tank/control box (-1.92)
      const leftPost = this.addStaticBox(lx - 1.78, y, -1.2, 0.32, 1.9, 0.26, staticMat);
      // Right post + bolted base (+1.68)
      const rightPost = this.addStaticBox(lx + 1.68, y, -1.2, 0.22, 1.9, 0.24, staticMat);
      this.liftPostBodies.push(
        { body: leftPost, x: lx - 1.78, z: -1.2, tier },
        { body: rightPost, x: lx + 1.68, z: -1.2, tier }
      );
    });

    // Exterior world boundary fences (expanded city district including both cross-streets & extended avenues)
    this.addStaticBox(0, 1, -58, 98, 1, 0.5, staticMat);
    this.addStaticBox(0, 1, 78, 98, 1, 0.5, staticMat);
    this.addStaticBox(-96, 1, 10, 0.5, 1, 68, staticMat);
    this.addStaticBox(96, 1, 10, 0.5, 1, 68, staticMat);

    // Parts Warehouse exterior building (left side)
    this.addStaticBox(-21, 2.2, -3, 4.5, 2.2, 4.5, staticMat);
    // Equipment Store exterior building (right side)
    this.eqShopBody = this.addStaticBox(24, 2.2, -3, 4.5, 2.2, 4.5, staticMat);
    // Auto Parts Store across the road (facing garage at z = 46.5)
    this.addStaticBox(0, 2.6, 46.5, 7.2, 2.6, 4.4, staticMat);

    // Extension back walls, front portals/doors, tire racks & tool carts (moved safely underground when inactive)
    [11.1, 17.3, 23.5, 29.7].forEach((bx, idx) => {
      const tier = idx + 2;
      this.bayBackBodies.push(this.addStaticBox(bx, -10, -8, 3.1, 2.5, 0.25, staticMat));
      this.bayDoorBodies.push({
        body: this.addStaticBox(bx, -10, 6, 2.35, 1.9, 0.18, staticMat),
        x: bx,
      });
      this.bayPillarBodies.push(
        { body: this.addStaticBox(bx - 2.675, -10, 6, 0.43, 2.5, 0.25, staticMat), x: bx - 2.675 },
        { body: this.addStaticBox(bx + 2.675, -10, 6, 0.43, 2.5, 0.25, staticMat), x: bx + 2.675 }
      );
      this.extPropBodies.push(
        { body: this.addStaticBox(bx - 1.3, -10, -7.2, 1.1, 0.9, 0.25, staticMat), x: bx - 1.3, y: 0.9, z: -7.2, tier },
        { body: this.addStaticBox(bx + 1.8, -10, -6.9, 0.44, 0.52, 0.26, staticMat), x: bx + 1.8, y: 0.52, z: -6.9, tier }
      );
    });
  }

  private syncExtraBayFrontColliders() {
    for (let i = 0; i < this.bayDoorBodies.length; i++) {
      const active = this.currentLiftCount >= i + 2;
      const door = this.bayDoorBodies[i];
      door.body.position.set(door.x, !active ? -10 : this.currentDoorOpen ? 6.5 : 1.9, 6);
      const pLeft = this.bayPillarBodies[i * 2];
      const pRight = this.bayPillarBodies[i * 2 + 1];
      if (pLeft) pLeft.body.position.set(pLeft.x, active ? 2.5 : -10, 6);
      if (pRight) pRight.body.position.set(pRight.x, active ? 2.5 : -10, 6);
    }
  }

  public setGarageTier(liftCount: number) {
    this.currentLiftCount = liftCount;
    const wall = this.expandedWallBodies[0];
    const eastX =
      liftCount >= 5 ? 32.8 : liftCount >= 4 ? 26.6 : liftCount >= 3 ? 20.4 : liftCount >= 2 ? 14.2 : 8;
    if (wall) {
      wall.position.set(eastX, 2.5, -1);
    }
    if (this.bayBackBodies[0]) this.bayBackBodies[0].position.set(11.1, liftCount >= 2 ? 2.5 : -10, -8);
    if (this.bayBackBodies[1]) this.bayBackBodies[1].position.set(17.3, liftCount >= 3 ? 2.5 : -10, -8);
    if (this.bayBackBodies[2]) this.bayBackBodies[2].position.set(23.5, liftCount >= 4 ? 2.5 : -10, -8);
    if (this.bayBackBodies[3]) this.bayBackBodies[3].position.set(29.7, liftCount >= 5 ? 2.5 : -10, -8);
    this.liftPostBodies.forEach((p) => {
      p.body.position.set(p.x, liftCount >= p.tier ? 1.9 : -10, p.z);
    });
    this.extPropBodies.forEach((p) => {
      p.body.position.set(p.x, liftCount >= p.tier ? p.y : -10, p.z);
    });
    this.syncExtraBayFrontColliders();
    if (this.eqShopBody) {
      const shopX = liftCount >= 5 ? 40.2 : liftCount >= 4 ? 34.4 : liftCount >= 3 ? 28.5 : 24;
      this.eqShopBody.position.set(shopX, 2.2, -3);
    }
  }

  public setDoorOpen(open: boolean) {
    this.currentDoorOpen = open;
    if (this.doorBody) {
      this.doorBody.position.set(0, open ? 6.5 : 1.9, 6);
    }
    this.syncExtraBayFrontColliders();
  }

  public startTestDriveVehicle(x: number, z: number, yaw: number) {
    this.stopTestDriveVehicle();
    const body = new CANNON.Body({
      mass: 1250,
      position: new CANNON.Vec3(x, 0.85, z),
      linearDamping: 0.35,
      angularDamping: 0.85,
      shape: new CANNON.Box(new CANNON.Vec3(0.95, 0.55, 2.2)),
    });
    body.quaternion.setFromEuler(0, yaw, 0);
    body.fixedRotation = true;
    this.world.addBody(body);
    this.testCarBody = body;
  }

  public stopTestDriveVehicle() {
    if (this.testCarBody) {
      this.world.removeBody(this.testCarBody);
      this.testCarBody = null;
    }
  }

  public step(dt: number) {
    const safeDt = Math.min(dt, 0.05);
    this.world.step(1 / 60, safeDt, 3);
  }
}
