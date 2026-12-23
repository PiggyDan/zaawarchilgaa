import React, { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import govikhangaiLogo from "./assets/logos/GKK.png";
import guulingoviLogo from "./assets/logos/guulingovi.png";
import tsagaanhadLogo from "./assets/logos/tsagaanhad.png";
import compactStill from "./assets/scene/truck-compact.webp";
import wideStill from "./assets/scene/truck-wide.webp";
import { buildRange } from "./scene/landscape.js";

/** Trailer decals, front to rear. */
const TRAILER_LOGOS = [govikhangaiLogo, tsagaanhadLogo, guulingoviLogo];

const COMPACT_WIDTH = 900;

/** How far the camera orbits, in radians, and rises, in metres. */
const ORBIT = 0.05;
const RISE = 0.22;

/** Frames slower than this, in seconds, drop to a simpler picture; far slower, to a still one. */
const SLOW_FRAME = 1 / 34;
const HOPELESS_FRAME = 1 / 11;

/** Shortest time between pictures, in ms: fast screens show every second or third. */
const FRAME_GAP = 13;

/**
 * Picture quality, best first: wheel positions blended for motion blur, and
 * resolution. Even the last keeps the logos crisp enough to read.
 */
const QUALITY = [
  { blur: 3, sharpness: 1 },
  { blur: 2, sharpness: 1 },
  { blur: 1, sharpness: 0.85 }
];

const farRange = buildRange({
  seed: 7,
  width: 1800,
  base: 470,
  peaks: [[120, 90, 300], [430, 150, 360], [760, 105, 300], [1090, 172, 400], [1430, 128, 320], [1720, 150, 340]],
  roughness: 14,
  columns: 104,
  rows: 11,
  shades: ["#7f93ab", "#8799b0", "#90a1b5", "#9aa9ba", "#a6b2bf", "#b2bbc4", "#bfc4c7"]
});

const nearRange = buildRange({
  seed: 23,
  width: 1800,
  base: 520,
  peaks: [[0, 84, 360], [300, 48, 300], [640, 62, 340], [980, 40, 320], [1350, 58, 360], [1760, 88, 380]],
  roughness: 9,
  columns: 110,
  rows: 9,
  shades: ["#5d6a76", "#67727b", "#727a7f", "#7f8382", "#8d8c85", "#9b9687", "#aaa28c"]
});

/** Two copies of a range end to end, so it can drift by one copy and start over. */
function RangeStrip({ id, range, height, children }) {
  return (
    <svg className="rangeStrip" viewBox={`0 0 3600 ${height}`}>
      <g id={id}>
        {range.map(({ d, fill }) => (
          <path key={fill} d={d} fill={fill} stroke={fill} strokeWidth="0.8" />
        ))}
        {children}
      </g>
      <use href={`#${id}`} x="1800" />
    </svg>
  );
}

/** Hoist tower, conveyor, silos and plant of a mine on the horizon. */
function MineWorks() {
  return (
    <>
      <defs>
        <linearGradient id="silo" x1="0" x2="1">
          <stop offset="0" stopColor="#d9d6cc" />
          <stop offset="0.28" stopColor="#b4bac0" />
          <stop offset="1" stopColor="#6d7a88" />
        </linearGradient>
        <linearGradient id="plantFace" x1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b9bec0" />
          <stop offset="1" stopColor="#8c979f" />
        </linearGradient>
      </defs>

      {/* Conveyor gallery */}
      <path d="M668 446L880 330L880 344L668 462Z" fill="#8d98a3" />
      <path d="M668 446L880 330" stroke="#d8cba8" strokeWidth="2" />
      <path d="M700 446V500M698 446L742 500M742 422V500M742 422L790 500M790 396V500M790 396L838 500M838 370V500" stroke="#76828e" strokeWidth="4" fill="none" />

      {/* Plant building */}
      <path d="M868 318L960 318L960 500L868 500Z" fill="url(#plantFace)" />
      <path d="M960 318L1006 334L1006 500L960 500Z" fill="#75818d" />
      <path d="M862 318L914 296L966 318L1012 335L960 312Z" fill="#a3a9ac" />
      <path d="M868 318H960" stroke="#d8cba8" strokeWidth="1.6" />
      {[0, 1, 2, 3].map((row) =>
        [0, 1, 2].map((col) => (
          <rect key={`${row}-${col}`} x={882 + col * 26} y={340 + row * 32} width="13" height="9" fill="#5f7489" opacity={(row + col) % 3 ? 0.85 : 0.25} />
        ))
      )}

      {/* Silos */}
      {[1030, 1086, 1142].map((x) => (
        <g key={x}>
          <rect x={x} y="352" width="48" height="148" fill="url(#silo)" />
          <path d={`M${x} 352L${x + 24} 330L${x + 48} 352Z`} fill="#c3c4bf" />
          <path d={`M${x} 392H${x + 48}M${x} 436H${x + 48}`} stroke="#5d6a77" strokeOpacity="0.6" strokeWidth="1.5" />
        </g>
      ))}
      <path d="M1040 326H1186M1040 316H1186M1040 316V330M1076 316V330M1112 316V330M1148 316V330M1186 316V330" stroke="#8f979c" strokeWidth="2" fill="none" />

      {/* Hoist tower */}
      <g stroke="#66737f" strokeWidth="5" fill="none">
        <path d="M592 500L612 268M668 500L648 268M596 452H664M600 404H660M604 356H656M608 312H652" />
        <path d="M596 452L660 404M664 452L600 404M600 404L656 356M660 404L604 356M604 356L652 312M656 356L608 312" strokeWidth="2.6" />
        <path d="M648 276L748 500" strokeWidth="6" />
      </g>
      <path d="M592 500L612 268" stroke="#d8cba8" strokeWidth="1.8" />
      <rect x="602" y="258" width="58" height="12" fill="#7b858d" />
      <g fill="#66737f" stroke="#d8cba8" strokeWidth="2.6">
        <circle cx="618" cy="244" r="15" />
        <circle cx="646" cy="244" r="15" />
      </g>
      <circle cx="632" cy="222" r="3" fill="#e2685c" />
    </>
  );
}

/** Fits the truck beside the title on wide screens and below it on narrow ones. */
function frameTruck(width, height, horizon) {
  if (width <= COMPACT_WIDTH) {
    const margin = Math.max(8, (width - 640) / 2);
    return { width, height, horizon, left: margin, right: width - margin, bottom: height * 0.88 };
  }
  const outer = Math.max(0, (width - 1180) / 2);
  return { width, height, horizon, left: outer + 0.335 * Math.min(width, 1500) - 14, right: Math.min(width - 6, width + 34 - outer * 0.5), bottom: height * 0.88 };
}

async function loadLogos() {
  return Promise.all(
    TRAILER_LOGOS.map(async (source) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      return image;
    })
  );
}

/**
 * The truck and highway, drawn live in 3D. Fills in `stage`, through which the
 * scene moves the truck. The stills are the same view exported from the
 * renderer, shown only where WebGL is unavailable; export them again if the
 * model, lighting or framing changes.
 */
function Truck({ stage, status, onStatus }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let stop = () => {};

    Promise.all([import("./scene/truckRenderer.js"), import("./scene/drive.js"), loadLogos()])
      .then(([{ createTruckRenderer }, { createDrive, PARKED }, logos]) => {
        const canvas = canvasRef.current;
        if (cancelled || !canvas) return;

        const draw = createTruckRenderer(canvas, logos);
        const step = createDrive();
        let motion = prefersStillness().matches ? PARKED : step(0);
        let frame = null;
        let level = 0;

        const render = () => {
          if (!frame) return;
          draw({ frame, motion, turn: stage.x * ORBIT, lift: stage.y * -RISE, blur: frame.width > COMPACT_WIDTH ? QUALITY[level].blur : 1 });
        };
        const resize = () => {
          const width = canvas.clientWidth;
          const height = canvas.clientHeight;
          if (!width || !height) return;
          // Sharp on dense screens, but capped so large ones stay smooth.
          const pixels = width > COMPACT_WIDTH ? 2.4e6 : 1.1e6;
          const scale = Math.min(window.devicePixelRatio || 1, 2.5, Math.sqrt(pixels / (width * height))) * QUALITY[level].sharpness;
          canvas.width = Math.round(width * scale);
          canvas.height = Math.round(height * scale);
          const horizon = parseFloat(getComputedStyle(canvas).getPropertyValue("--horizon")) / 100;
          frame = frameTruck(width, height, height * horizon);
          render();
        };
        const lost = () => onStatus("still");

        stage.advance = (seconds) => {
          motion = step(seconds);
          render();
        };
        /** Trades quality for speed; false once there is none left to trade. */
        stage.simplify = () => {
          if (level === QUALITY.length - 1) return false;
          level += 1;
          resize();
          return true;
        };

        const observer = new ResizeObserver(resize);
        observer.observe(canvas);
        canvas.addEventListener("webglcontextlost", lost);
        resize();
        onStatus("live");

        stop = () => {
          observer.disconnect();
          canvas.removeEventListener("webglcontextlost", lost);
        };
      })
      .catch(() => {
        if (!cancelled) onStatus("still");
      });

    return () => {
      cancelled = true;
      stop();
    };
  }, [stage, onStatus]);

  return (
    <div className={`truck truck--${status}`}>
      {status === "still" && (
        <picture>
          <source media={`(max-width: ${COMPACT_WIDTH}px)`} srcSet={compactStill} />
          <img src={wideStill} alt="" draggable="false" />
        </picture>
      )}
      <canvas ref={canvasRef} />
    </div>
  );
}

const prefersStillness = () => window.matchMedia("(prefers-reduced-motion: reduce)");

/** Whether motion is welcome, following the system setting as it changes. */
function useMotionAllowed() {
  const [allowed, setAllowed] = useState(() => !prefersStillness().matches);
  useEffect(() => {
    const query = prefersStillness();
    const update = () => setAllowed(!query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return allowed;
}

/** Decorative highway scene behind the page title. */
export function HeroScene({ children }) {
  const sceneRef = useRef(null);
  // Camera position, and the truck's controls once it is ready.
  const [stage] = useState(() => ({ x: 0, y: 0, advance: null, simplify: null }));
  const [status, setStatus] = useState("loading");
  const [paused, setPaused] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const motionAllowed = useMotionAllowed();

  const canMove = status === "live" && motionAllowed;
  const moving = canMove && !paused && onScreen;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    observer.observe(sceneRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!moving) return undefined;

    const scene = sceneRef.current;
    const pointer = { x: 0, y: 0 };
    let last = 0;
    let elapsed = 0;
    let slowness = 1 / 60;
    let measured = 0;
    let request = 0;

    const tick = (now) => {
      request = requestAnimationFrame(tick);
      if (now - last < FRAME_GAP) return;
      const took = last ? (now - last) / 1000 : 1 / 60;
      last = now;
      // Longer gaps are the browser resuming, not the truck jumping ahead.
      const seconds = Math.min(took, 0.05);
      elapsed += seconds;

      // The camera leans towards the pointer and, on large screens, breathes.
      const drift = window.innerWidth > COMPACT_WIDTH ? Math.min(1, elapsed / 6) : 0;
      const ease = 1 - Math.exp(-4.4 * seconds);
      stage.x += (pointer.x * 0.8 + drift * 0.2 * Math.sin(elapsed / 7) - stage.x) * ease;
      stage.y += (pointer.y * 0.8 + drift * 0.2 * Math.sin(elapsed / 11) - stage.y) * ease;
      scene.style.setProperty("--px", stage.x.toFixed(4));
      stage.advance(seconds);

      if (took < 0.5) slowness += (took - slowness) * 0.05;
      measured += 1;
      if (measured > 60 && slowness > SLOW_FRAME) {
        measured = 0;
        if (!stage.simplify() && slowness > HOPELESS_FRAME) setPaused(true);
      }
    };
    request = requestAnimationFrame(tick);

    const move = (e) => {
      if (e.pointerType !== "mouse") return;
      const box = scene.getBoundingClientRect();
      pointer.x = ((e.clientX - box.left) / box.width) * 2 - 1;
      pointer.y = ((e.clientY - box.top) / box.height) * 2 - 1;
    };
    const leave = () => {
      pointer.x = 0;
      pointer.y = 0;
    };
    scene.addEventListener("pointermove", move);
    scene.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(request);
      scene.removeEventListener("pointermove", move);
      scene.removeEventListener("pointerleave", leave);
    };
  }, [moving, stage]);

  return (
    <div className={`scene ${moving ? "scene--moving" : ""}`} ref={sceneRef}>
      <div className="hero-visual" aria-hidden="true">
        <div className="scene-layer layerSky" />
        <svg className="scene-layer layerClouds" preserveAspectRatio="none">
          <filter id="clouds" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.0035 0.013" numOctaves="5" seed="8" />
            <feColorMatrix values="0 0 0 0 1  0 0 0 0 0.99  0 0 0 0 0.96  3.4 0 0 0 -1.55" />
          </filter>
          <rect width="100%" height="100%" filter="url(#clouds)" />
        </svg>
        <div className="scene-layer layerFar">
          <RangeStrip id="far-range" range={farRange} height={470} />
        </div>
        <div className="scene-layer layerNear">
          <RangeStrip id="near-range" range={nearRange} height={520}>
            <svg x="585" y="401" width="264" height="120" viewBox="560 200 660 300" opacity="0.93">
              <MineWorks />
            </svg>
          </RangeStrip>
        </div>
        <div className="scene-layer layerHaze" />
        <div className="scene-layer layerTruck">
          <Truck stage={stage} status={status} onStatus={setStatus} />
        </div>
      </div>
      <div className="sceneShade" aria-hidden="true" />
      {children}
      {canMove && (
        <button
          type="button"
          className="sceneToggle"
          aria-label={paused ? "Хөдөлгөөнийг үргэлжлүүлэх" : "Хөдөлгөөнийг зогсоох"}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      )}
    </div>
  );
}
