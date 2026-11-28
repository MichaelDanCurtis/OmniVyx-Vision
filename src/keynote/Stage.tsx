import { memo, useEffect, useRef, useState } from 'react';
import type { Look, Scene, Score } from './score';
import { ordinal } from './score';
import resonance from './art/resonance.webp';
import field from './art/field.webp';
import aperture from './art/aperture.webp';
import coda from './art/coda.webp';
import approach from './art/approach.webp';
import passage from './art/passage.webp';
import resonanceFilm from './art/resonance.mp4';
import fieldFilm from './art/field.mp4';

export const plates: Partial<Record<Look, string>> = {
  resonance,
  field,
  aperture,
  coda,
  approach,
  passage,
};
const films: Partial<Record<Look, string>> = {
  resonance: resonanceFilm,
  field: fieldFilm,
};

function wavePath(phase: number) {
  let d = '';
  for (let strand = 0; strand < 30; strand++) {
    for (let j = 0; j <= 100; j++) {
      const t = j / 100;
      const amplitude =
        Math.pow(Math.sin(t * Math.PI), 1.3) *
        (75 + 48 * Math.cos(t * 10 - 0.7));
      const y =
        160 +
        amplitude * Math.sin(11 * t + strand * 0.112 + phase) +
        24 * (strand / 29 - 0.5) * Math.sin(Math.PI * t);
      d += (j === 0 ? 'M' : 'L') + (t * 600).toFixed(0) + ' ' + y.toFixed(1);
    }
  }
  return d;
}
const waveFrames = Array.from({ length: 17 }, (_, i) =>
  wavePath((Math.PI * 2 * i) / 16),
);
const waveAnimation = waveFrames.join(';');

function Signal({ moving }: { moving: boolean }) {
  return (
    <svg
      className="k-signal"
      viewBox="0 0 620 350"
      aria-label="Illustrated acoustic wave"
      role="img"
    >
      <g stroke="currentColor" strokeOpacity=".22" strokeWidth="1">
        {[0, 1, 2, 3, 4].map((i) => (
          <path key={i} d={`M10 ${40 + i * 60}h600`} strokeDasharray="2 6" />
        ))}
        {Array.from({ length: 61 }, (_, i) => (
          <path key={i} d={`M${10 + i * 10} 308v${i % 5 === 0 ? 10 : 4}`} />
        ))}
      </g>
      <path
        transform="translate(10,0)"
        stroke="#af3523"
        strokeWidth="1.15"
        fill="none"
        d={waveFrames[0]}
      >
        {moving && (
          <animate
            attributeName="d"
            values={waveAnimation}
            dur="9s"
            repeatCount="indefinite"
          />
        )}
      </path>
      <g className="k-plot-label" fill="currentColor">
        <text x="10" y="342">
          0
        </text>
        <text x="604" y="342" textAnchor="end">
          1.0 s
        </text>
      </g>
    </svg>
  );
}

function Chart({ scene }: { scene: Scene }) {
  const values = scene.series!;
  const max = Math.max(...values.map((p) => p.value), 1);
  const step = 10 ** Math.floor(Math.log10(max));
  const ceiling = Math.ceil(max / step) * step;
  const coords = values.map((p, i) => ({
    x: 67 + (i * 455) / (values.length - 1),
    y: 255 - (p.value / ceiling) * 190,
  }));
  const line = coords.map((p) => p.x + ',' + p.y).join(' ');
  return (
    <svg
      className="k-chart"
      viewBox="0 0 570 318"
      role="img"
      aria-label={
        scene.caption +
        ' (' +
        scene.unit +
        '). ' +
        values.map((p) => p.label + ' ' + p.value).join(', ')
      }
    >
      <g fill="currentColor" className="k-plot-label">
        <text x="8" y="27">
          {scene.unit}
        </text>
      </g>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <line
            x1="58"
            x2="542"
            y1={255 - i * 47.5}
            y2={255 - i * 47.5}
            stroke="#496160"
            strokeDasharray="2 5"
          />
          <text
            className="k-plot-label"
            x="45"
            y={259 - i * 47.5}
            textAnchor="end"
            fill="#b9cfca"
          >
            {Number(((ceiling * i) / 4).toPrecision(3))}
          </text>
        </g>
      ))}
      <polygon
        points={coords[0].x + ',255 ' + line + ' ' + coords.at(-1)!.x + ',255'}
        fill="#8ed5bb"
        fillOpacity=".10"
      />
      <polyline
        className="k-series"
        points={line}
        pathLength="1"
        fill="none"
        stroke="#aaf3d4"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      {values.map((p, i) => (
        <g
          key={i}
          className="k-point"
          style={{ animationDelay: i * 0.12 + 's' }}
        >
          <circle cx={coords[i].x} cy={coords[i].y} r="5" fill="#b8fee2" />
          <text
            x={coords[i].x}
            y={coords[i].y - 15}
            textAnchor="middle"
            fill="white"
            fontSize="18"
          >
            {p.value}
          </text>
          <text
            x={coords[i].x}
            y="289"
            textAnchor="middle"
            className="k-plot-label"
            fill="#cedbd7"
          >
            {p.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

function Plate({ scene, moving }: { scene: Scene; moving: boolean }) {
  const img = scene.image || plates[scene.art];
  const film = scene.video || (!scene.image && films[scene.art]);
  return (
    <div
      className="k-framing"
      style={{
        transform: 'scale(' + (scene.framing?.zoom ?? 1) + ')',
        transformOrigin:
          (scene.framing?.focusX ?? 0.5) * 100 +
          '% ' +
          (scene.framing?.focusY ?? 0.5) * 100 +
          '%',
      }}
    >
      {img && <img className="k-plate" src={img} alt="" draggable={false} />}
      {moving && film && (
        <video
          className="k-plate"
          src={film}
          poster={img}
          muted
          loop
          autoPlay
          playsInline
          preload="auto"
          aria-hidden="true"
        />
      )}
    </div>
  );
}

export const Thumbnail = memo(function Thumbnail({ scene }: { scene: Scene }) {
  return (
    <span className={'k-thumbnail look-' + scene.art}>
      {scene.art === 'signal' ? (
        <Signal moving={false} />
      ) : scene.art === 'chart' ? (
        <Chart scene={scene} />
      ) : (
        <Plate scene={scene} moving={false} />
      )}
    </span>
  );
});

export const Stage = memo(function Stage({
  score,
  index,
}: {
  score: Score;
  index: number;
}) {
  const prev = useRef(index);
  const [outgoing, setOutgoing] = useState<number | null>(null);
  const [reduced, setReduced] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  // Keep the previous frame underneath the incoming shot until its dissolve finishes.
  const last = prev.current !== index ? prev.current : outgoing;
  useEffect(() => {
    if (prev.current === index) return;
    setOutgoing(prev.current);
    prev.current = index;
    const id = setTimeout(() => setOutgoing(null), 700);
    return () => clearTimeout(id);
  }, [index]);
  return (
    <div className="k-stage" aria-label="Audience stage">
      {[...new Set([last, index])]
        .filter((n): n is number => n !== null && !!score.scenes[n])
        .map((n) => {
          const s = score.scenes[n];
          const lines = s.title.split('\n');
          return (
            <section
              className={
                'k-shot look-' + s.art + (n === index ? ' k-in' : ' k-out')
              }
              key={n}
              aria-hidden={n !== index}
            >
              <div
                className="k-camera"
                data-move={s.camera}
                style={{ animationDuration: Math.max(4, s.seconds) + 's' }}
              >
                <Plate scene={s} moving={!reduced} />
              </div>
              <div className="k-scrim" />
              <div className="k-folio">
                <span>
                  <i />
                  {score.brand}
                </span>
                <span>
                  {score.title} &nbsp;/&nbsp; {ordinal(n)}
                </span>
              </div>
              <div className="k-type">
                {s.art === 'chart' && s.series && s.series[0].value > 0 && (
                  <strong className="k-multiple">
                    {Number(
                      (s.series.at(-1)!.value / s.series[0].value).toFixed(2),
                    )}
                    <em>×</em>
                  </strong>
                )}
                <h1>
                  {lines.map((line, i) => (
                    <span key={i}>
                      {i === lines.length - 1 && lines.length > 1 ? (
                        <em>{line}</em>
                      ) : (
                        line
                      )}
                      {i < lines.length - 1 ? ' ' : ''}
                    </span>
                  ))}
                </h1>
                <p>{s.caption}</p>
              </div>
              {s.art === 'signal' && <Signal moving={!reduced} />}
              {s.art === 'chart' && <Chart scene={s} />}
              <div className="k-registration" aria-hidden="true">
                <i />
                <b />
                <i />
              </div>
            </section>
          );
        })}
    </div>
  );
});
