import type Phaser from "phaser";
import { MATCH_REWARDS } from "@/lib/constants";

export type MatchResultPayload = {
  outcome: "win" | "draw" | "loss";
  homeScore: number;
  awayScore: number;
  goals: number;
  assists: number;
  cleanSheet: boolean;
  passes: number;
  successfulPasses: number;
  tackles: number;
  interceptions: number;
  shots: number;
  shotsOnTarget: number;
  motm: boolean;
  xpEarned: number;
  /** Present when the match was decided on penalties after a draw */
  penalties?: { home: number; away: number };
};

type Team = "home" | "away";

interface PlayerSprite extends Phaser.Physics.Arcade.Image {
  team: Team;
  role: "gk" | "outfield";
  stamina: number;
  isHuman?: boolean;
  homeX: number;
  homeY: number;
}

export async function createPracticeMatchGame(
  parent: HTMLElement,
  onComplete: (result: MatchResultPayload) => void,
  options: { difficulty?: number; night?: boolean; weather?: string } = {}
) {
  const Phaser = (await import("phaser")).default;
  const difficulty = options.difficulty ?? 1;
  const night = options.night ?? true;

  let destroyed = false;

  class PracticeMatchScene extends Phaser.Scene {
    ball!: Phaser.Physics.Arcade.Image;
    players: PlayerSprite[] = [];
    human!: PlayerSprite;
    cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
    keys!: Record<string, Phaser.Input.Keyboard.Key>;
    homeScore = 0;
    awayScore = 0;
    matchTime = 90; // seconds compressed half
    hud!: Phaser.GameObjects.Text;
    celebration!: Phaser.GameObjects.Text;
    stats = {
      goals: 0,
      assists: 0,
      passes: 0,
      successfulPasses: 0,
      tackles: 0,
      interceptions: 0,
      shots: 0,
      shotsOnTarget: 0,
    };
    possession: PlayerSprite | null = null;
    /** Last player who touched / released the ball (for throw-ins) */
    lastToucher: PlayerSprite | null = null;
    /** Active restart: throw-in, goal kick, or corner */
    restart: null | {
      type: "throw-in" | "goal-kick" | "corner";
      team: Team;
    } = null;
    /** Prevents instant reclaim right after a pass/shot */
    ballLockedUntil = 0;
    /** Prevents one goal registering many times in a row */
    goalLockedUntil = 0;
    /** Cooldown so out-of-bounds doesn't re-trigger */
    outLockedUntil = 0;
    paused = false;
    ended = false;
    W = 960;
    H = 540;
    /** Pitch lines (matches drawn field) */
    FIELD = { left: 40, right: 920, top: 40, bottom: 500 };
    hudKey = "";
    aiFrame = 0;

    constructor() {
      super("PracticeMatch");
    }

    create() {
      const g = this.add.graphics();
      g.fillStyle(night ? 0x0d3d12 : 0x1b7a2a, 1);
      g.fillRect(0, 0, this.W, this.H);
      g.lineStyle(2, 0xffffff, 0.7);
      g.strokeRect(40, 40, this.W - 80, this.H - 80);
      g.strokeCircle(this.W / 2, this.H / 2, 60);
      g.lineBetween(this.W / 2, 40, this.W / 2, this.H - 40);
      g.strokeRect(40, this.H / 2 - 70, 50, 140);
      g.strokeRect(this.W - 90, this.H / 2 - 70, 50, 140);
      g.fillStyle(0xffffff, 0.15);
      g.fillRect(20, this.H / 2 - 40, 20, 80);
      g.fillRect(this.W - 40, this.H / 2 - 40, 20, 80);

      if (options.weather === "Rain") {
        for (let i = 0; i < 12; i++) {
          const drop = this.add.rectangle(
            Math.random() * this.W,
            Math.random() * this.H,
            1,
            8,
            0xaaccff,
            0.35
          );
          this.tweens.add({
            targets: drop,
            y: this.H + 10,
            duration: 700 + Math.random() * 700,
            repeat: -1,
            onRepeat: () => {
              drop.y = -10;
              drop.x = Math.random() * this.W;
            },
          });
        }
      }

      // Include the net pockets so the ball can actually enter the goals
      this.physics.world.setBounds(16, 40, this.W - 32, this.H - 80);

      this.ball = this.physics.add.image(this.W / 2, this.H / 2, "") as Phaser.Physics.Arcade.Image;
      // Classic black-and-white soccer ball texture
      const S = 32;
      const ballGfx = this.make.graphics({ x: 0, y: 0 });
      ballGfx.fillStyle(0xf4f4f4, 1);
      ballGfx.fillCircle(S / 2, S / 2, S / 2 - 1);
      ballGfx.lineStyle(1.5, 0x222222, 1);
      ballGfx.strokeCircle(S / 2, S / 2, S / 2 - 1);
      // Center black pentagon
      ballGfx.fillStyle(0x141414, 1);
      const cx = S / 2;
      const cy = S / 2 - 1;
      const pr = 5;
      ballGfx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
        const x = cx + Math.cos(a) * pr;
        const y = cy + Math.sin(a) * pr;
        if (i === 0) ballGfx.moveTo(x, y);
        else ballGfx.lineTo(x, y);
      }
      ballGfx.closePath();
      ballGfx.fillPath();
      // Surrounding patches
      const outer = [
        [cx, cy - 10],
        [cx + 9, cy - 3],
        [cx + 6, cy + 8],
        [cx - 6, cy + 8],
        [cx - 9, cy - 3],
      ];
      for (const [px, py] of outer) {
        ballGfx.fillStyle(0x1a1a1a, 1);
        ballGfx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
          const x = px + Math.cos(a) * 3.2;
          const y = py + Math.sin(a) * 3.2;
          if (i === 0) ballGfx.moveTo(x, y);
          else ballGfx.lineTo(x, y);
        }
        ballGfx.closePath();
        ballGfx.fillPath();
      }
      // Seam hex rings
      ballGfx.lineStyle(1, 0x333333, 0.9);
      ballGfx.strokeCircle(cx, cy, 9);
      ballGfx.generateTexture("ball", S, S);
      ballGfx.destroy();
      this.ball.setTexture("ball");
      this.ball.setDisplaySize(18, 18);
      this.ball.setCircle(16);
      this.ball.setBounce(0.2);
      // Ball can leave the pitch so we can award throw-ins / goal kicks
      this.ball.setCollideWorldBounds(false);
      // Linear drag only — damping+high drag was causing curve/accel glitches
      this.ball.setDamping(false);
      this.ball.setDrag(60, 60);
      this.ball.setMaxVelocity(400);
      (this.ball.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);

      const homePositions = [
        { x: 80, y: 270, role: "gk" as const },
        { x: 220, y: 130, role: "outfield" as const },
        { x: 220, y: 410, role: "outfield" as const },
        { x: 380, y: 270, role: "outfield" as const },
        { x: 520, y: 270, role: "outfield" as const },
      ];
      const awayPositions = [
        { x: 880, y: 270, role: "gk" as const },
        { x: 740, y: 130, role: "outfield" as const },
        { x: 740, y: 410, role: "outfield" as const },
        { x: 580, y: 270, role: "outfield" as const },
        { x: 440, y: 270, role: "outfield" as const },
      ];

      const mkPlayer = (x: number, y: number, team: Team, role: "gk" | "outfield", human = false) => {
        const color = team === "home" ? 0xffc107 : 0xef4444;
        const key = `p-${team}-${x}-${y}`;
        const pg = this.make.graphics({ x: 0, y: 0 });
        pg.fillStyle(color, 1);
        pg.fillCircle(12, 12, 12);
        if (human) {
          pg.lineStyle(2, 0xffffff, 1);
          pg.strokeCircle(12, 12, 12);
        }
        pg.generateTexture(key, 24, 24);
        pg.destroy();
        const p = this.physics.add.image(x, y, key) as PlayerSprite;
        p.setCircle(12);
        p.setCollideWorldBounds(true);
        p.setDrag(300);
        p.team = team;
        p.role = role;
        p.stamina = 100;
        p.isHuman = human;
        p.homeX = x;
        p.homeY = y;
        this.players.push(p);
        return p;
      };

      homePositions.forEach((pos, i) =>
        mkPlayer(pos.x, pos.y, "home", pos.role, i === 4)
      );
      awayPositions.forEach((pos) => mkPlayer(pos.x, pos.y, "away", pos.role));
      this.human = this.players.find((p) => p.isHuman)!;

      // Overlap (not collider) so the ball never blocks player movement when carrying
      this.players.forEach((p) => {
        this.physics.add.overlap(p, this.ball, () => {
          if (this.restart) return;
          if (this.possession) return;
          if (this.time.now < this.ballLockedUntil) return;
          if (Phaser.Math.Distance.Between(p.x, p.y, this.ball.x, this.ball.y) < 28) {
            this.possession = p;
            this.lastToucher = p;
          }
        });
      });

      this.cursors = this.input.keyboard!.createCursorKeys();
      this.keys = this.input.keyboard!.addKeys("W,A,S,D,SHIFT,SPACE,Q,E,R,F,C,X,Z,CTRL,TAB,ESC") as Record<
        string,
        Phaser.Input.Keyboard.Key
      >;

      this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
        if (this.ended || this.paused) return;
        if (this.possession !== this.human) {
          if (
            !this.restart &&
            this.time.now >= this.ballLockedUntil &&
            Phaser.Math.Distance.Between(this.human.x, this.human.y, this.ball.x, this.ball.y) < 36
          ) {
            this.possession = this.human;
            this.lastToucher = this.human;
          }
        }
        if (this.possession !== this.human) return;

        // Map click through camera so FIT scaling aims at the real cursor
        const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
        const angle = Phaser.Math.Angle.Between(
          this.human.x,
          this.human.y,
          world.x,
          world.y
        );
        // button: 0 = left (shoot), 2 = right (pass)
        // Throw-ins must be passed in; goal kicks can be kicked either way
        if (pointer.button === 0) {
          if (this.restart?.type === "throw-in") {
            this.pass(angle, 190);
          } else {
            this.shoot(angle, 300);
          }
        } else if (pointer.button === 2) {
          this.pass(angle, 190);
        }
      });
      this.input.mouse?.disableContextMenu();

      this.hud = this.add
        .text(this.W / 2, 12, "", {
          fontFamily: "monospace",
          fontSize: "16px",
          color: "#ffc107",
        })
        .setOrigin(0.5, 0)
        .setDepth(10);

      this.celebration = this.add
        .text(this.W / 2, this.H / 2, "", {
          fontFamily: "Arial Black",
          fontSize: "48px",
          color: "#ffc107",
        })
        .setOrigin(0.5)
        .setDepth(20)
        .setAlpha(0);

      this.time.addEvent({
        delay: 1000,
        loop: true,
        callback: () => {
          if (this.paused || this.ended) return;
          this.matchTime -= 1;
          if (this.matchTime <= 0) this.endMatch();
        },
      });
    }

    shoot(angle: number, power: number, from?: PlayerSprite) {
      if (this.restart?.type === "throw-in") {
        // Throw-ins must be passed in, not shot
        this.pass(angle, Math.min(power, 200), from);
        return;
      }
      this.stats.shots += 1;
      this.releaseBall(angle, power, from ?? this.possession ?? this.human);
    }

    pass(angle: number, power: number, from?: PlayerSprite) {
      this.stats.passes += 1;
      this.stats.successfulPasses += 1;
      this.releaseBall(angle, power, from ?? this.possession ?? this.human);
    }

    releaseBall(angle: number, power: number, from: PlayerSprite) {
      const ballBody = this.ball.body as Phaser.Physics.Arcade.Body;
      ballBody.enable = true;
      ballBody.setAcceleration(0, 0);
      ballBody.setAllowGravity(false);
      // Nudge off the kicker so overlap doesn't instantly reclaim
      const startX = from.x + Math.cos(angle) * 30;
      const startY = from.y + Math.sin(angle) * 30;
      this.ball.setPosition(startX, startY);
      // Straight-line velocity toward the aim angle — no side forces
      this.ball.setVelocity(Math.cos(angle) * power, Math.sin(angle) * power);
      this.lastToucher = from;
      this.possession = null;
      this.restart = null;
      this.ballLockedUntil = this.time.now + 450;
      this.outLockedUntil = this.time.now + 200;
    }

    update() {
      if (this.ended) return;
      if (Phaser.Input.Keyboard.JustDown(this.keys.ESC)) {
        this.paused = !this.paused;
      }
      if (this.paused) {
        this.hud.setText("PAUSED — Esc to resume");
        return;
      }

      const speed = (this.keys.SHIFT?.isDown ? 220 : 150) * (this.human.stamina / 100);
      let vx = 0;
      let vy = 0;
      if (this.keys.A?.isDown || this.cursors.left?.isDown) vx -= 1;
      if (this.keys.D?.isDown || this.cursors.right?.isDown) vx += 1;
      if (this.keys.W?.isDown || this.cursors.up?.isDown) vy -= 1;
      if (this.keys.S?.isDown || this.cursors.down?.isDown) vy += 1;
      if (vx || vy) {
        const len = Math.hypot(vx, vy) || 1;
        this.human.setVelocity((vx / len) * speed, (vy / len) * speed);
        if (this.keys.SHIFT?.isDown) this.human.stamina = Math.max(20, this.human.stamina - 0.08);
      } else {
        this.human.setVelocity(0, 0);
        this.human.stamina = Math.min(100, this.human.stamina + 0.05);
      }

      if (this.possession === this.human) {
        // Keep ball in front of movement so it never blocks WASD (esp. right)
        const moveLen = Math.hypot(vx, vy);
        const ox = moveLen > 0 ? (vx / moveLen) * 16 : 0;
        const oy = moveLen > 0 ? (vy / moveLen) * 16 : 0;
        this.ball.setPosition(this.human.x + ox, this.human.y + oy);
        this.ball.setVelocity(0, 0);
      }

      // While anyone is carrying, disable ball physics so it can't block movement
      const ballBody = this.ball.body as Phaser.Physics.Arcade.Body;
      ballBody.enable = this.possession === null;

      // Keyboard actions
      if (this.possession === this.human) {
        const facing = this.human.body!.velocity.length() > 10
          ? Math.atan2(this.human.body!.velocity.y, this.human.body!.velocity.x)
          : 0;
        if (Phaser.Input.Keyboard.JustDown(this.keys.Q)) this.pass(facing, 250);
        if (Phaser.Input.Keyboard.JustDown(this.keys.E)) this.pass(facing - 0.4, 230);
        if (Phaser.Input.Keyboard.JustDown(this.keys.R)) this.pass(facing, 220);
        if (Phaser.Input.Keyboard.JustDown(this.keys.X)) {
          if (this.restart?.type === "throw-in") this.pass(facing, 200);
          else this.shoot(facing, 320);
        }
        if (Phaser.Input.Keyboard.JustDown(this.keys.Z)) {
          if (this.restart?.type === "throw-in") this.pass(facing - 0.5, 190);
          else this.shoot(facing - 0.5, 220);
        }
        if (Phaser.Input.Keyboard.JustDown(this.keys.SPACE)) {
          this.human.x += Math.cos(facing) * 20;
        }
      }

      if (Phaser.Input.Keyboard.JustDown(this.keys.TAB)) {
        const mates = this.players.filter((p) => p.team === "home" && p.role !== "gk");
        const idx = mates.indexOf(this.human);
        const next = mates[(idx + 1) % mates.length];
        this.human.isHuman = false;
        // redraw simple: just swap control flag
        next.isHuman = true;
        this.human = next;
      }

      if (!this.restart && (this.keys.F?.isDown || this.keys.CTRL?.isDown)) {
        const near = this.players.find(
          (p) =>
            p.team === "away" &&
            Phaser.Math.Distance.Between(this.human.x, this.human.y, p.x, p.y) < 40
        );
        if (near && this.possession === near) {
          this.possession = this.human;
          this.lastToucher = this.human;
          this.stats.tackles += 1;
        }
        if (
          !this.possession &&
          Phaser.Math.Distance.Between(this.human.x, this.human.y, this.ball.x, this.ball.y) < 40
        ) {
          this.possession = this.human;
          this.lastToucher = this.human;
          this.stats.interceptions += 1;
        }
      }

      this.updateAI();
      this.checkGoals();
      this.checkOutOfBounds();

      const restartLabel =
        this.restart?.type === "throw-in"
          ? "  THROW-IN (pass in)"
          : this.restart?.type === "goal-kick"
            ? "  GOAL KICK"
            : this.restart?.type === "corner"
              ? "  CORNER"
              : "";
      const nextHud = `Academy ${this.homeScore} - ${this.awayScore} Visitors   ${this.matchTime}s   STA ${Math.round(this.human.stamina)}${restartLabel}`;
      if (nextHud !== this.hudKey) {
        this.hudKey = nextHud;
        this.hud.setText(nextHud);
      }
    }

    updateAI() {
      const AI_SPEED = 125;
      const BALL_PRESS_RANGE = 160;
      const SEPARATION = 75;
      this.aiFrame += 1;
      const doSeparation = this.aiFrame % 2 === 0;

      // During a restart, only the taker acts on the ball; others hold shape
      if (this.restart && this.possession) {
        const taker = this.possession;
        for (const p of this.players) {
          if (p.isHuman) continue;
          if (p === taker) {
            this.ball.setPosition(p.x + (p.team === "home" ? 12 : -12), p.y);
            this.ball.setVelocity(0, 0);
            continue;
          }
          const shapeX = Phaser.Math.Clamp(p.homeX, 80, this.W - 80);
          this.physics.moveTo(p, shapeX, p.homeY, AI_SPEED * 0.7);
        }
        return;
      }

      const homeMates = this.players.filter((p) => p.team === "home");
      const awayMates = this.players.filter((p) => p.team === "away");

      for (const p of this.players) {
        if (p.isHuman) continue;
        const attackDir = p.team === "home" ? 1 : -1;
        const mates = (p.team === "home" ? homeMates : awayMates).filter((o) => o !== p);
        const distToBall = Phaser.Math.Distance.Between(p.x, p.y, this.ball.x, this.ball.y);

        // Soft separation so teammates don't clump (every other frame)
        let sepX = 0;
        let sepY = 0;
        if (doSeparation) {
          for (const m of mates) {
            const d = Phaser.Math.Distance.Between(p.x, p.y, m.x, m.y);
            if (d > 0 && d < SEPARATION) {
              sepX += (p.x - m.x) / d;
              sepY += (p.y - m.y) / d;
            }
          }
        }

        if (p.role === "gk") {
          const goalX = p.team === "home" ? 80 : this.W - 80;
          const targetY = Phaser.Math.Clamp(this.ball.y, this.H / 2 - 60, this.H / 2 + 60);
          this.physics.moveTo(p, goalX + sepX * 8, targetY + sepY * 8, AI_SPEED);
          if (
            !this.restart &&
            distToBall < 40 &&
            this.time.now >= this.ballLockedUntil &&
            Math.random() < 0.05
          ) {
            this.possession = p;
            this.lastToucher = p;
            const clearAngle = p.team === "home" ? 0 : Math.PI;
            this.time.delayedCall(200, () => {
              if (this.possession === p) this.pass(clearAngle, 220, p);
            });
          }
          continue;
        }

        const hasBall = this.possession === p;
        const nearBall = distToBall < BALL_PRESS_RANGE;

        if (hasBall) {
          this.ball.x = p.x + attackDir * 12;
          this.ball.y = p.y;
          this.ball.setVelocity(0, 0);
          if (Math.random() < 0.02 * difficulty) {
            const towardGoal = p.team === "home" ? 0 : Math.PI;
            if (Math.abs(p.x - (p.team === "home" ? this.W - 60 : 60)) < 220) {
              this.shoot(towardGoal + (Math.random() - 0.5) * 0.35, 280, p);
            } else {
              const options = mates.filter((m) => m.role === "outfield");
              const target = options.sort(
                (a, b) =>
                  Math.abs(a.y - p.y) + (a.x - p.x) * -attackDir -
                  (Math.abs(b.y - p.y) + (b.x - p.x) * -attackDir)
              )[0];
              if (target) {
                const angle = Phaser.Math.Angle.Between(p.x, p.y, target.x, target.y);
                this.pass(angle, 190, p);
              } else {
                this.pass(towardGoal + (Math.random() - 0.5) * 0.6, 190, p);
              }
            }
          } else {
            const advanceX = Phaser.Math.Clamp(
              p.homeX + attackDir * 40 + (this.ball.x - this.W / 2) * 0.15,
              100,
              this.W - 100
            );
            this.physics.moveTo(p, advanceX + sepX * 20, p.homeY + sepY * 20, AI_SPEED);
          }
        } else if (nearBall && this.possession?.team !== p.team) {
          // Any CPU close to a free/opponent ball runs at it at 125
          this.physics.moveTo(p, this.ball.x + sepX * 10, this.ball.y + sepY * 10, AI_SPEED);
          if (
            distToBall < 30 &&
            this.time.now >= this.ballLockedUntil &&
            Math.random() < 0.05 * difficulty
          ) {
            this.possession = p;
            this.lastToucher = p;
          }
        } else if (this.possession?.team === p.team) {
          const supportX = Phaser.Math.Clamp(
            this.possession.x + attackDir * 70 + (p.homeX - this.W / 2) * 0.15,
            80,
            this.W - 80
          );
          const supportY = Phaser.Math.Clamp(
            p.homeY + (this.possession.y - p.homeY) * 0.2,
            80,
            this.H - 80
          );
          this.physics.moveTo(p, supportX + sepX * 25, supportY + sepY * 25, AI_SPEED);
        } else {
          // Hold spaced shape until close enough to press
          const shapeX = Phaser.Math.Clamp(
            p.homeX + (this.ball.x - this.W / 2) * 0.2,
            p.team === "home" ? 100 : this.W / 2,
            p.team === "home" ? this.W / 2 : this.W - 100
          );
          const shapeY = Phaser.Math.Clamp(
            p.homeY + (this.ball.y - this.H / 2) * 0.15,
            90,
            this.H - 90
          );
          this.physics.moveTo(p, shapeX + sepX * 30, shapeY + sepY * 30, AI_SPEED);
        }
      }
    }

    checkOutOfBounds() {
      if (this.ended || this.restart) return;
      if (this.time.now < this.outLockedUntil || this.time.now < this.goalLockedUntil) return;

      const { left, right, top, bottom } = this.FIELD;
      const mouthTop = this.H / 2 - 55;
      const mouthBot = this.H / 2 + 55;
      const bx = this.ball.x;
      const by = this.ball.y;

      // If a carrier walks the ball out, they put it out
      if (this.possession) {
        this.lastToucher = this.possession;
      }

      // Sidelines (touchlines) → throw-in for the team that didn't put it out
      if (by < top) {
        this.startThrowIn(bx, top + 8, "top");
        return;
      }
      if (by > bottom) {
        this.startThrowIn(bx, bottom - 8, "bottom");
        return;
      }

      // End lines outside the goal mouth → goal kick or corner by last touch
      const inMouth = by >= mouthTop && by <= mouthBot;
      if (!inMouth && bx < left) {
        this.resolveEndLine("home", by);
        return;
      }
      if (!inMouth && bx > right) {
        this.resolveEndLine("away", by);
        return;
      }

      // Ball deep in the net pocket but outside mouth height still counts as end-line out
      if (!inMouth && (bx < 20 || bx > this.W - 20)) {
        this.resolveEndLine(bx < this.W / 2 ? "home" : "away", by);
      }
    }

    /**
     * End-line out (not a goal):
     * - Defending team puts it out over their own end → corner for the attackers
     * - Attacking team puts it out → goal kick for the defending keeper
     * Yellow/home defends left; red/away defends right.
     */
    resolveEndLine(end: Team, ballY: number) {
      const putOutBy = this.lastToucher?.team ?? (end === "home" ? "away" : "home");
      if (putOutBy === end) {
        // Own end line → other team's corner
        const attacking: Team = end === "home" ? "away" : "home";
        this.startCorner(attacking, end, ballY);
      } else {
        this.startGoalKick(end);
      }
    }

    /** Team that didn't last touch gets the ball at the exit point and must pass it in */
    startThrowIn(atX: number, atY: number, _side: "top" | "bottom") {
      const putOutBy = this.lastToucher?.team ?? "away";
      const team: Team = putOutBy === "home" ? "away" : "home";
      const x = Phaser.Math.Clamp(atX, this.FIELD.left + 20, this.FIELD.right - 20);
      const y = atY;

      this.possession = null;
      this.ball.setVelocity(0, 0);
      this.ball.setPosition(x, y);
      (this.ball.body as Phaser.Physics.Arcade.Body).enable = false;

      // Prefer human if their team; else nearest outfield teammate
      const candidates = this.players.filter((p) => p.team === team && p.role === "outfield");
      let taker =
        candidates.find((p) => p.isHuman) ??
        candidates.sort(
          (a, b) =>
            Phaser.Math.Distance.Between(a.x, a.y, x, y) -
            Phaser.Math.Distance.Between(b.x, b.y, x, y)
        )[0];
      if (!taker) return;

      taker.setPosition(x, y + (y < this.H / 2 ? 18 : -18));
      taker.setVelocity(0, 0);
      this.possession = taker;
      this.lastToucher = taker;
      this.restart = { type: "throw-in", team };
      this.ballLockedUntil = this.time.now + 999999;
      this.outLockedUntil = this.time.now + 800;
      this.ball.setPosition(taker.x, taker.y);

      this.celebration.setText("THROW-IN").setAlpha(1);
      this.tweens.add({ targets: this.celebration, alpha: 0, duration: 900 });

      // AI auto-passes in after a short pause
      if (!taker.isHuman) {
        this.time.delayedCall(700, () => {
          if (this.restart?.type !== "throw-in" || this.possession !== taker) return;
          const infield = team === "home" ? 0.35 : Math.PI - 0.35;
          const mates = this.players.filter(
            (p) => p.team === team && p !== taker && p.role === "outfield"
          );
          const target = mates.sort(
            (a, b) =>
              Phaser.Math.Distance.Between(taker.x, taker.y, a.x, a.y) -
              Phaser.Math.Distance.Between(taker.x, taker.y, b.x, b.y)
          )[0];
          if (target) {
            const angle = Phaser.Math.Angle.Between(taker.x, taker.y, target.x, target.y);
            this.pass(angle, 180, taker);
          } else {
            this.pass(infield + (Math.random() - 0.5) * 0.5, 180, taker);
          }
        });
      } else {
        // Human can take it when ready — unlock isn't needed; they already have possession
        this.ballLockedUntil = this.time.now + 300;
      }
    }

    /** Corner for the attacking team at the flag nearest where it went out */
    startCorner(attacking: Team, endLine: Team, ballY: number) {
      const left = endLine === "home";
      const top = ballY < this.H / 2;
      const x = left ? this.FIELD.left + 14 : this.FIELD.right - 14;
      const y = top ? this.FIELD.top + 14 : this.FIELD.bottom - 14;

      this.possession = null;
      this.ball.setVelocity(0, 0);
      this.ball.setPosition(x, y);
      (this.ball.body as Phaser.Physics.Arcade.Body).enable = false;

      const candidates = this.players.filter((p) => p.team === attacking && p.role === "outfield");
      const taker =
        candidates.find((p) => p.isHuman) ??
        candidates.sort(
          (a, b) =>
            Phaser.Math.Distance.Between(a.x, a.y, x, y) -
            Phaser.Math.Distance.Between(b.x, b.y, x, y)
        )[0];
      if (!taker) return;

      taker.setPosition(x + (left ? 16 : -16), y + (top ? 16 : -16));
      taker.setVelocity(0, 0);
      this.possession = taker;
      this.lastToucher = taker;
      this.restart = { type: "corner", team: attacking };
      this.ballLockedUntil = this.time.now + 999999;
      this.outLockedUntil = this.time.now + 800;
      this.ball.setPosition(taker.x, taker.y);

      this.celebration.setText("CORNER").setAlpha(1);
      this.tweens.add({ targets: this.celebration, alpha: 0, duration: 900 });

      // Nudge attackers toward the box; defenders mark near goal
      const boxX = left ? 120 : this.W - 120;
      for (const p of this.players) {
        if (p === taker) continue;
        if (p.team === attacking && p.role === "outfield") {
          p.setPosition(
            Phaser.Math.Clamp(boxX + (Math.random() - 0.5) * 60, 80, this.W - 80),
            Phaser.Math.Clamp(this.H / 2 + (Math.random() - 0.5) * 100, 90, this.H - 90)
          );
        }
      }

      if (!taker.isHuman) {
        this.time.delayedCall(800, () => {
          if (this.restart?.type !== "corner" || this.possession !== taker) return;
          const targetX = left ? 90 : this.W - 90;
          const targetY = this.H / 2 + (Math.random() - 0.5) * 70;
          const angle = Phaser.Math.Angle.Between(taker.x, taker.y, targetX, targetY);
          this.pass(angle, 240, taker);
        });
      } else {
        this.ballLockedUntil = this.time.now + 300;
      }
    }

    /** End-line out by the attackers → that end's goalie takes a goal kick */
    startGoalKick(defending: Team) {
      const gk = this.players.find((p) => p.team === defending && p.role === "gk");
      if (!gk) return;

      const kickX = defending === "home" ? this.FIELD.left + 55 : this.FIELD.right - 55;
      const kickY = this.H / 2;

      this.possession = null;
      this.ball.setVelocity(0, 0);
      gk.setPosition(kickX, kickY);
      gk.setVelocity(0, 0);
      this.ball.setPosition(kickX + (defending === "home" ? 20 : -20), kickY);
      (this.ball.body as Phaser.Physics.Arcade.Body).enable = false;

      this.possession = gk;
      this.lastToucher = gk;
      this.restart = { type: "goal-kick", team: defending };
      this.ballLockedUntil = this.time.now + 999999;
      this.outLockedUntil = this.time.now + 800;

      this.celebration.setText("GOAL KICK").setAlpha(1);
      this.tweens.add({ targets: this.celebration, alpha: 0, duration: 900 });

      // Push opponents out of the box a bit
      for (const p of this.players) {
        if (p.team === defending || p === gk) continue;
        if (defending === "home" && p.x < 200) p.x = 220 + Math.random() * 40;
        if (defending === "away" && p.x > this.W - 200) p.x = this.W - 220 - Math.random() * 40;
      }

      if (!gk.isHuman) {
        this.time.delayedCall(900, () => {
          if (this.restart?.type !== "goal-kick" || this.possession !== gk) return;
          const clearAngle = defending === "home" ? -0.15 + Math.random() * 0.3 : Math.PI - 0.15 + Math.random() * 0.3;
          // Goal kick = keeper kicks it out
          this.pass(clearAngle, 260, gk);
        });
      } else {
        this.ballLockedUntil = this.time.now + 300;
      }
    }

    checkGoals() {
      if (this.ended || this.restart || this.time.now < this.goalLockedUntil) return;

      // Goal mouth matches the drawn nets (center ± ~half net height, with a little forgiveness)
      const mouthTop = this.H / 2 - 55;
      const mouthBot = this.H / 2 + 55;
      const inMouth = this.ball.y >= mouthTop && this.ball.y <= mouthBot;
      if (!inMouth) return;

      // Left net → Visitors (away) score
      if (this.ball.x <= 42) {
        this.goal("away");
        return;
      }
      // Right net → Academy (home) score
      if (this.ball.x >= this.W - 42) {
        this.goal("home");
      }
    }

    goal(team: Team) {
      this.goalLockedUntil = this.time.now + 2000;
      this.restart = null;
      if (team === "home") {
        this.homeScore += 1;
        this.stats.goals += 1;
        this.stats.shotsOnTarget += 1;
      } else {
        this.awayScore += 1;
      }
      this.celebration.setText("GOAL!").setAlpha(1);
      this.tweens.add({ targets: this.celebration, alpha: 0, duration: 1500 });
      this.resetKickoff();
    }

    /** Ball to center + every player back to their own-side kickoff spot */
    resetKickoff() {
      this.possession = null;
      this.restart = null;
      this.lastToucher = null;
      this.ballLockedUntil = this.time.now + 600;
      this.outLockedUntil = this.time.now + 600;
      const ballBody = this.ball.body as Phaser.Physics.Arcade.Body;
      ballBody.enable = true;
      this.ball.setPosition(this.W / 2, this.H / 2);
      this.ball.setVelocity(0, 0);
      this.players.forEach((p) => {
        p.setVelocity(0, 0);
        p.setPosition(p.homeX, p.homeY);
        p.stamina = 100;
      });
    }

    endMatch() {
      if (this.ended) return;
      this.ended = true;
      const outcome =
        this.homeScore > this.awayScore
          ? "win"
          : this.homeScore < this.awayScore
            ? "loss"
            : "draw";
      let xp = MATCH_REWARDS[outcome];
      xp += this.stats.goals * MATCH_REWARDS.goal;
      xp += this.stats.assists * MATCH_REWARDS.assist;
      xp += this.stats.successfulPasses * MATCH_REWARDS.successfulPass;
      xp += this.stats.tackles * MATCH_REWARDS.tackle;
      xp += this.stats.interceptions * MATCH_REWARDS.interception;
      const cleanSheet = this.awayScore === 0;
      if (cleanSheet) xp += MATCH_REWARDS.cleanSheet;
      if (this.stats.goals >= 3) xp += MATCH_REWARDS.hatTrick;
      const motm = this.stats.goals + this.stats.assists >= 2 || outcome === "win";
      if (motm) xp += MATCH_REWARDS.motm;

      if (outcome === "draw") {
        this.celebration
          .setText(`${this.homeScore}-${this.awayScore} — PENALTIES`)
          .setAlpha(1);
      } else {
        this.celebration
          .setText(`${outcome.toUpperCase()} ${this.homeScore}-${this.awayScore}`)
          .setAlpha(1);
      }

      this.time.delayedCall(1800, () => {
        if (!destroyed) {
          onComplete({
            outcome,
            homeScore: this.homeScore,
            awayScore: this.awayScore,
            goals: this.stats.goals,
            assists: this.stats.assists,
            cleanSheet,
            passes: this.stats.passes,
            successfulPasses: this.stats.successfulPasses,
            tackles: this.stats.tackles,
            interceptions: this.stats.interceptions,
            shots: this.stats.shots,
            shotsOnTarget: this.stats.shotsOnTarget,
            motm,
            xpEarned: xp,
          });
        }
      });
    }
  }

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: 960,
    height: 540,
    backgroundColor: "#0a1a0f",
    fps: { target: 60, smoothStep: true },
    render: { antialias: false, roundPixels: true },
    physics: {
      default: "arcade",
      arcade: { debug: false, fps: 60 },
    },
    scene: PracticeMatchScene,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
  });

  return {
    destroy: () => {
      destroyed = true;
      game.destroy(true);
    },
  };
}
