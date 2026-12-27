import { useId } from "react";
import { AudioLines } from "lucide-react";
export function Brand() {
  return (
    <a className="brand" href="/" dir="ltr" lang="en">
      <span>
        <AudioLines strokeWidth={2.6} />
      </span>
      side b<span className="dot">.</span>
    </a>
  );
}
export function Sleeve() {
  const id = useId();
  return (
    <svg viewBox="0 0 580 560" aria-hidden="true" className="sleeve">
      <defs>
        <pattern id={id} width="3" height="3" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".57" fill="#121e25" opacity=".24" />
        </pattern>
      </defs>
      <g transform="translate(343 255) rotate(16)">
        <circle r="209" fill="#172327" />
        {Array.from({ length: 41 }, (_, i) => (
          <circle
            key={i}
            r={73 + i * 3.15}
            fill="none"
            stroke={i % 7 ? "#3b4140" : "#717266"}
            strokeWidth={i % 7 ? 0.75 : 1.4}
          />
        ))}
        <circle r="69" fill="#f6bc47" />
        <circle r="8" fill="#fbecd0" />
        <path
          d="M-30 -28q30 -34 60 0M-28 31h56"
          stroke="#28332c"
          strokeWidth="6"
          fill="none"
        />
      </g>
      <g transform="translate(40 119) rotate(-9 188 185)">
        <rect width="374" height="374" fill="#ff6337" />
        <circle cx="188" cy="163" r="108" fill="#ffca63" />
        {Array.from({ length: 12 }, (_, i) => (
          <path
            key={i}
            d={`M0 ${112 + i * 15} C100 ${70 + i * 16} 176 ${322 + i * 9} 374 ${139 + i * 16} V374 H0Z`}
            fill={["#274e50", "#93b9a7", "#f7ebd0", "#234449"][i % 4]}
          />
        ))}
        <path fill="#192c2b" d="M0 313 Q84 255 183 320T374 313V374H0Z" />
        <rect width="374" height="374" fill={"url(#" + id + ")"} />
        <text
          x="21"
          y="35"
          fontSize="15"
          fontFamily="monospace"
          letterSpacing="2"
          fill="#202b27"
        >
          SIDE B / 07
        </text>
        <text
          x="351"
          y="352"
          textAnchor="end"
          fontFamily="monospace"
          fontSize="11"
          letterSpacing="3"
          fill="#fff4ce"
        >
          STEREO
        </text>
      </g>
    </svg>
  );
}
const palettes = [
  ["#20413d", "#f7ab75", "#ffa637", "#efdabc"],
  ["#95b8c7", "#123a5e", "#e26a41", "#e9d9ad"],
  ["#f77443", "#ffcb57", "#992333", "#241f2b"],
  ["#333154", "#b4b9e0", "#ebb1b7", "#58467d"],
  ["#9fc3af", "#255348", "#f6d89e", "#fc713d"],
  ["#ffcf63", "#e45329", "#921c26", "#fff2d9"],
  ["#e4acc8", "#3d4466", "#9f6380", "#fde7cd"],
  ["#424535", "#94ab7b", "#f7eed1", "#eb6d47"],
];
export function Cover({
  id,
  title,
  fa = false,
}: {
  id: string;
  title: string;
  fa?: boolean;
}) {
  const n = Number(id.split(":")[1]) || 0,
    [a, b, c, d] = palettes[(n + Math.floor(n / 8)) % 8],
    grain = useId();
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="240"
      height="240"
      className="cover"
      viewBox="0 0 240 240"
      role="img"
      aria-label={fa ? "جلد " + title : title + " cover"}
    >
      <defs>
        <filter id={grain}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".8"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
      </defs>
      <rect width="240" height="240" fill={a} />
      {n % 5 === 0 ? (
        <>
          <circle cx="120" cy="120" r="94" fill={c} />
          {Array.from({ length: 10 }, (_, i) => (
            <path
              key={i}
              fill="none"
              d={`M0 ${105 + i * 14}Q120 ${17 + i * 18} 240 ${126 + i * 14}`}
              stroke={i % 2 ? b : d}
              strokeWidth="10"
            />
          ))}
        </>
      ) : n % 5 === 1 ? (
        <g transform="rotate(-35 120 120)">
          {Array.from({ length: 9 }, (_, i) => (
            <rect
              key={i}
              x={12 + i * 25}
              y={-40 + ((i * 57) % 100)}
              width="22"
              rx="11"
              height="260"
              fill={[b, c, d][i % 3]}
            />
          ))}
        </g>
      ) : n % 5 === 2 ? (
        <>
          {Array.from({ length: 24 }, (_, i) => (
            <ellipse
              key={i}
              cx="120"
              cy="66"
              rx={16 + (n % 13)}
              ry="54"
              transform={`rotate(${i * 15} 120 120)`}
              fill={i % 2 ? b : c}
            />
          ))}
          <circle cx="120" cy="120" r="39" fill={d} />
        </>
      ) : n % 5 === 3 ? (
        <>
          {Array.from({ length: 16 }, (_, i) => (
            <circle
              key={i}
              cx={80 + i * 6}
              cy={134 - i * 2}
              r={124 - i * 7}
              fill={[a, b, c, d][i % 4]}
            />
          ))}
        </>
      ) : (
        <>
          <circle cx={70 + n * 2} cy="95" r="61" fill={d} />
          <path d="M0 70L133 170 240 83V240H0" fill={b} />
          <path d="M0 159L85 113 240 210V240H0" fill={c} />
          <path d="M0 194Q110 225 240 115V240H0" fill={d} />
        </>
      )}
      <rect
        width="240"
        height="240"
        filter={"url(#" + grain + ")"}
        opacity=".19"
      />
    </svg>
  );
}
