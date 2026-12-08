const LIGHT_PALETTE = [
  '#0284C7', // Sky
  '#7C3AED', // Violet
  '#D97706', // Amber
  '#0D9488', // Teal
  '#E11D48', // Rose
  '#4F46E5', // Indigo
  '#EA580C', // Orange
  '#059669', // Emerald
];

const DARK_PALETTE = [
  '#38BDF8', // Sky
  '#A78BFA', // Violet
  '#FBBF24', // Amber
  '#2DD4BF', // Teal
  '#FB7185', // Rose
  '#818CF8', // Indigo
  '#FB923C', // Orange
  '#34D399', // Emerald
];

function getThemeColors(theme) {
  const isDark = theme === 'dark';
  return {
    isDark,
    palette: isDark ? DARK_PALETTE : LIGHT_PALETTE,
    bg: isDark ? '#12161C' : '#FFFFFF',
    text: isDark ? '#F3F4F6' : '#09090B',
    muted: isDark ? '#9CA3AF' : '#52525B',
    grid: isDark ? '#232A35' : '#E4E4E7',
    sky: isDark ? '#38BDF8' : '#0284C7',
    indigo: isDark ? '#818CF8' : '#4F46E5',
    violet: isDark ? '#A78BFA' : '#7C3AED',
    violetSoft: isDark ? 'rgba(167, 139, 250, 0.22)' : 'rgba(124, 58, 237, 0.16)',
    amber: isDark ? '#FBBF24' : '#D97706',
    rose: isDark ? '#FB7185' : '#E11D48',
    emerald: isDark ? '#34D399' : '#059669',
  };
}

function formatAxisTick(val) {
  if (!Number.isFinite(val)) return '0';
  if (Math.abs(val) < 10 && !Number.isInteger(val)) {
    return val.toFixed(1);
  }
  return Math.round(val).toLocaleString();
}

function EmptyChart({ message, colors, heightClass = 'h-[220px]' }) {
  return (
    <svg
      viewBox="0 0 640 240"
      preserveAspectRatio="xMidYMid meet"
      className={`w-full ${heightClass} block`}
    >
      <rect x="0" y="0" width="640" height="240" fill={colors.bg} />
      <text
        x="320"
        y="120"
        textAnchor="middle"
        fill={colors.muted}
        fontSize="12"
        fontFamily="Inter, sans-serif"
      >
        {message}
      </text>
    </svg>
  );
}

/**
 * VizCharts — Multi-color, easy-to-read SVG chart renderers for DataPeek.
 */
function VizCharts({ chartType, data, theme, svgRef, heightClass = 'h-[220px]' }) {
  const colors = getThemeColors(theme);

  if (!data) {
    return (
      <EmptyChart
        message="Select axes to render chart."
        colors={colors}
        heightClass={heightClass}
      />
    );
  }

  // 1. HISTOGRAM (Sky Blue)
  if (chartType === 'histogram') {
    const bins = data.bins || [];
    if (bins.length === 0) {
      return (
        <EmptyChart
          message="No numerical data available for histogram."
          colors={colors}
          heightClass={heightClass}
        />
      );
    }
    const maxCount = Math.max(1, ...bins.map((b) => b.count));
    const padL = 46;
    const padR = 16;
    const padT = 18;
    const padB = 42;
    const plotW = 640 - padL - padR;
    const plotH = 240 - padT - padB;
    const barW = plotW / bins.length;

    return (
      <svg
        ref={svgRef}
        viewBox="0 0 640 240"
        preserveAspectRatio="xMidYMid meet"
        className={`w-full ${heightClass} block`}
      >
        <rect x="0" y="0" width="640" height="240" fill={colors.bg} />
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={640 - padR} y2={y} stroke={colors.grid} strokeWidth="1" />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fill={colors.muted}
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round(maxCount * t)}
              </text>
            </g>
          );
        })}
        {bins.map((b, idx) => {
          const h = (b.count / maxCount) * plotH;
          const x = padL + idx * barW + 2;
          const y = padT + plotH - h;
          return (
            <g key={idx}>
              <rect
                x={x}
                y={y}
                width={Math.max(4, barW - 4)}
                height={Math.max(1, h)}
                rx="2"
                fill={colors.sky}
                opacity="0.88"
              >
                <title>{`${b.label}: ${b.count} records`}</title>
              </rect>
              {(bins.length <= 10 || idx % 2 === 0) && (
                <text
                  x={x + Math.max(4, barW - 4) / 2}
                  y={padT + plotH + 15}
                  textAnchor="middle"
                  fill={colors.muted}
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {String(b.min)}
                </text>
              )}
            </g>
          );
        })}
        <text
          x={padL + plotW / 2}
          y={232}
          textAnchor="middle"
          fill={colors.muted}
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          {data.column} (Value Range)
        </text>
      </svg>
    );
  }

  // 2. BAR CHART (Distinct Multi-Color Bars + Value Labels)
  if (chartType === 'bar') {
    const items = data.items || [];
    if (items.length === 0) {
      return (
        <EmptyChart
          message="No categorical data available for bar chart."
          colors={colors}
          heightClass={heightClass}
        />
      );
    }
    const maxVal = Math.max(1, ...items.map((i) => i.value));
    const padL = 50;
    const padR = 16;
    const padT = 22;
    const padB = items.length > 6 ? 58 : 46;
    const plotW = 640 - padL - padR;
    const plotH = 240 - padT - padB;
    const step = plotW / items.length;
    const barW = Math.min(44, step * 0.68);

    return (
      <svg
        ref={svgRef}
        viewBox="0 0 640 240"
        preserveAspectRatio="xMidYMid meet"
        className={`w-full ${heightClass} block`}
      >
        <rect x="0" y="0" width="640" height="240" fill={colors.bg} />
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={640 - padR} y2={y} stroke={colors.grid} strokeWidth="1" />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fill={colors.muted}
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatAxisTick(maxVal * t)}
              </text>
            </g>
          );
        })}
        {items.map((item, idx) => {
          const h = (item.value / maxVal) * plotH;
          const x = padL + idx * step + (step - barW) / 2;
          const y = padT + plotH - h;
          const barColor = colors.palette[idx % colors.palette.length];
          const rawLabel = String(item.label ?? '');
          const shortLabel =
            rawLabel.length > 9 ? `${rawLabel.slice(0, 8)}…` : rawLabel;
          const labelX = x + barW / 2;
          const labelY = padT + plotH + 14;
          return (
            <g key={idx}>
              <rect x={x} y={y} width={barW} height={Math.max(1, h)} rx="3" fill={barColor}>
                <title>{`${rawLabel}: ${item.value.toLocaleString()}`}</title>
              </rect>
              {items.length <= 10 && (
                <text
                  x={labelX}
                  y={Math.max(12, y - 5)}
                  textAnchor="middle"
                  fill={colors.text}
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {item.value.toLocaleString()}
                </text>
              )}
              <text
                x={labelX}
                y={labelY}
                textAnchor={items.length > 6 ? 'end' : 'middle'}
                transform={items.length > 6 ? `rotate(-25 ${labelX} ${labelY})` : undefined}
                fill={colors.muted}
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
              >
                {shortLabel}
              </text>
            </g>
          );
        })}
        <text
          x={padL + plotW / 2}
          y={232}
          textAnchor="middle"
          fill={colors.muted}
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          {data.x_column} &bull; {data.y_label}
        </text>
      </svg>
    );
  }

  // 3. LINE CHART (Indigo Line + Soft Area Fill)
  if (chartType === 'line') {
    const rawPoints = data.points || [];
    const points = rawPoints.filter(
      (p) => p && p.label !== undefined && Number.isFinite(Number(p.value))
    );
    if (points.length === 0) {
      return (
        <EmptyChart
          message="No data points available for line chart."
          colors={colors}
          heightClass={heightClass}
        />
      );
    }
    const vals = points.map((p) => p.value);
    const minVal = Math.min(0, ...vals);
    const maxVal = Math.max(1, ...vals);
    const span = maxVal - minVal || 1;
    const padL = 52;
    const padR = 16;
    const padT = 18;
    const padB = 42;
    const plotW = 640 - padL - padR;
    const plotH = 240 - padT - padB;

    const coords = points.map((p, idx) => {
      const x =
        points.length === 1
          ? padL + plotW / 2
          : padL + (idx / (points.length - 1)) * plotW;
      const y = padT + plotH - ((p.value - minVal) / span) * plotH;
      return { ...p, x, y };
    });

    const polyline = coords.map((c) => `${c.x},${c.y}`).join(' ');
    const areaPath =
      coords.length > 1
        ? `M ${coords[0].x},${padT + plotH} L ${coords.map((c) => `${c.x},${c.y}`).join(' L ')} L ${coords[coords.length - 1].x},${padT + plotH} Z`
        : '';

    return (
      <svg
        ref={svgRef}
        viewBox="0 0 640 240"
        preserveAspectRatio="xMidYMid meet"
        className={`w-full ${heightClass} block`}
      >
        <rect x="0" y="0" width="640" height="240" fill={colors.bg} />
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={640 - padR} y2={y} stroke={colors.grid} strokeWidth="1" />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fill={colors.muted}
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round(minVal + span * t).toLocaleString()}
              </text>
            </g>
          );
        })}
        {areaPath && <path d={areaPath} fill={colors.indigo} opacity="0.12" />}
        {coords.length > 1 && (
          <polyline
            fill="none"
            stroke={colors.indigo}
            strokeWidth="2.25"
            strokeLinejoin="round"
            points={polyline}
          />
        )}
        {coords.map((c, idx) => {
          const lbl = String(c.label ?? '');
          return (
            <g key={idx}>
              <circle cx={c.x} cy={c.y} r="3.5" fill={colors.indigo} stroke={colors.bg} strokeWidth="1">
                <title>{`${lbl}: ${Number(c.value).toLocaleString()}`}</title>
              </circle>
              {(idx === 0 || idx === coords.length - 1 || idx === Math.floor(coords.length / 2)) && (
                <text
                  x={c.x}
                  y={padT + plotH + 15}
                  textAnchor="middle"
                  fill={colors.muted}
                  fontSize="9.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {lbl.length > 12 ? `${lbl.slice(0, 11)}…` : lbl}
                </text>
              )}
            </g>
          );
        })}
        <text
          x={padL + plotW / 2}
          y={232}
          textAnchor="middle"
          fill={colors.muted}
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          {data.x_column} &rarr; {data.y_label}
        </text>
      </svg>
    );
  }

  // 4. SCATTER PLOT (Amber Points)
  if (chartType === 'scatter') {
    const rawPoints = data.points || [];
    const points = rawPoints.filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y));
    if (points.length === 0) {
      return (
        <EmptyChart
          message="No numeric pairs available for scatter plot."
          colors={colors}
          heightClass={heightClass}
        />
      );
    }
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;
    const padL = 56;
    const padR = 16;
    const padT = 18;
    const padB = 42;
    const plotW = 640 - padL - padR;
    const plotH = 240 - padT - padB;

    return (
      <svg
        ref={svgRef}
        viewBox="0 0 640 240"
        preserveAspectRatio="xMidYMid meet"
        className={`w-full ${heightClass} block`}
      >
        <rect x="0" y="0" width="640" height="240" fill={colors.bg} />
        {[0, 0.5, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          const x = padL + plotW * t;
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={640 - padR} y2={y} stroke={colors.grid} strokeWidth="1" />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fill={colors.muted}
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round(minY + spanY * t).toLocaleString()}
              </text>
              <text
                x={x}
                y={padT + plotH + 15}
                textAnchor="middle"
                fill={colors.muted}
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round(minX + spanX * t).toLocaleString()}
              </text>
            </g>
          );
        })}
        {points.map((p, idx) => {
          const cx = padL + ((p.x - minX) / spanX) * plotW;
          const cy = padT + plotH - ((p.y - minY) / spanY) * plotH;
          return (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r="4"
              fill={colors.amber}
              stroke={colors.bg}
              strokeWidth="0.8"
              opacity="0.85"
            >
              <title>{`${data.x_column}: ${p.x} | ${data.y_column}: ${p.y}`}</title>
            </circle>
          );
        })}
        <text
          x={padL + plotW / 2}
          y={232}
          textAnchor="middle"
          fill={colors.muted}
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          X: {data.x_column} &bull; Y: {data.y_column}
        </text>
      </svg>
    );
  }

  // 5. BOX PLOT (Violet Box + Amber Median Line)
  if (chartType === 'box') {
    const boxes = data.boxes || [];
    if (boxes.length === 0) {
      return (
        <EmptyChart
          message="No numerical data available for box plot."
          colors={colors}
          heightClass={heightClass}
        />
      );
    }
    const minVal = Math.min(...boxes.map((b) => b.min));
    const maxVal = Math.max(...boxes.map((b) => b.max));
    const span = maxVal - minVal || 1;
    const padL = 56;
    const padR = 16;
    const padT = 18;
    const padB = 42;
    const plotW = 640 - padL - padR;
    const plotH = 240 - padT - padB;
    const step = plotW / boxes.length;
    const boxW = Math.min(40, step * 0.48);

    const toY = (v) => padT + plotH - ((v - minVal) / span) * plotH;

    return (
      <svg
        ref={svgRef}
        viewBox="0 0 640 240"
        preserveAspectRatio="xMidYMid meet"
        className={`w-full ${heightClass} block`}
      >
        <rect x="0" y="0" width="640" height="240" fill={colors.bg} />
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={640 - padR} y2={y} stroke={colors.grid} strokeWidth="1" />
              <text
                x={padL - 8}
                y={y + 3.5}
                textAnchor="end"
                fill={colors.muted}
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                {Math.round(minVal + span * t).toLocaleString()}
              </text>
            </g>
          );
        })}
        {boxes.map((b, idx) => {
          const cx = padL + idx * step + step / 2;
          const yMin = toY(b.min);
          const yQ1 = toY(b.q1);
          const yMed = toY(b.median);
          const yQ3 = toY(b.q3);
          const yMax = toY(b.max);
          return (
            <g key={idx}>
              <line x1={cx} y1={yMin} x2={cx} y2={yMax} stroke={colors.muted} strokeWidth="1.5" />
              <line x1={cx - 8} y1={yMin} x2={cx + 8} y2={yMin} stroke={colors.muted} strokeWidth="1.5" />
              <line x1={cx - 8} y1={yMax} x2={cx + 8} y2={yMax} stroke={colors.muted} strokeWidth="1.5" />
              <rect
                x={cx - boxW / 2}
                y={yQ3}
                width={boxW}
                height={Math.max(2, yQ1 - yQ3)}
                fill={colors.violetSoft}
                stroke={colors.violet}
                strokeWidth="1.75"
                rx="2"
              >
                <title>{`${b.label}\nMin: ${b.min} | Q1: ${b.q1} | Median: ${b.median} | Q3: ${b.q3} | Max: ${b.max}`}</title>
              </rect>
              <line
                x1={cx - boxW / 2}
                y1={yMed}
                x2={cx + boxW / 2}
                y2={yMed}
                stroke={colors.amber}
                strokeWidth="2.5"
              />
              <text
                x={cx}
                y={padT + plotH + 15}
                textAnchor="middle"
                fill={colors.muted}
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {b.label.length > 10 ? `${b.label.slice(0, 9)}…` : b.label}
              </text>
            </g>
          );
        })}
        <text
          x={padL + plotW / 2}
          y={232}
          textAnchor="middle"
          fill={colors.muted}
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          {data.y_column} (Min / Q1 / Median / Q3 / Max)
        </text>
      </svg>
    );
  }

  // 6. PIE / DONUT (Multi-Hue Palette)
  if (chartType === 'pie') {
    const items = data.items || [];
    const total = items.reduce((acc, i) => acc + i.value, 0);
    if (items.length === 0 || total <= 0) {
      return (
        <EmptyChart
          message="No categorical data available for donut chart."
          colors={colors}
          heightClass={heightClass}
        />
      );
    }
    const cx = 190;
    const cy = 120;
    const rOuter = 86;
    const rInner = 48;

    const slices = items.reduce((acc, item, idx) => {
      const prevAngle = idx === 0 ? -Math.PI / 2 : acc[idx - 1].nextAngle;
      const frac = item.value / total;
      const nextAngle = prevAngle + frac * Math.PI * 2;
      const largeArc = frac > 0.5 ? 1 : 0;
      const x1 = cx + rOuter * Math.cos(prevAngle);
      const y1 = cy + rOuter * Math.sin(prevAngle);
      const x2 = cx + rOuter * Math.cos(nextAngle);
      const y2 = cy + rOuter * Math.sin(nextAngle);
      const x3 = cx + rInner * Math.cos(nextAngle);
      const y3 = cy + rInner * Math.sin(nextAngle);
      const x4 = cx + rInner * Math.cos(prevAngle);
      const y4 = cy + rInner * Math.sin(prevAngle);

      const d =
        frac >= 0.9999
          ? `M ${cx} ${cy - rOuter} A ${rOuter} ${rOuter} 0 1 1 ${cx - 0.01} ${cy - rOuter} L ${cx - 0.01} ${cy - rInner} A ${rInner} ${rInner} 0 1 0 ${cx} ${cy - rInner} Z`
          : `M ${x1} ${y1} A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2} ${y2} L ${x3} ${y3} A ${rInner} ${rInner} 0 ${largeArc} 0 ${x4} ${y4} Z`;

      acc.push({
        ...item,
        nextAngle,
        pct: (frac * 100).toFixed(1),
        color: colors.palette[idx % colors.palette.length],
        d,
      });
      return acc;
    }, []);

    return (
      <svg
        ref={svgRef}
        viewBox="0 0 640 240"
        preserveAspectRatio="xMidYMid meet"
        className={`w-full ${heightClass} block`}
      >
        <rect x="0" y="0" width="640" height="240" fill={colors.bg} />
        {slices.map((s, idx) => (
          <path key={idx} d={s.d} fill={s.color} stroke={colors.bg} strokeWidth="2">
            <title>{`${s.label}: ${s.value.toLocaleString()} (${s.pct}%)`}</title>
          </path>
        ))}
        <text
          x={cx}
          y={cy - 2}
          textAnchor="middle"
          fill={colors.text}
          fontSize="13"
          fontWeight="600"
          fontFamily="JetBrains Mono, monospace"
        >
          {total.toLocaleString()}
        </text>
        <text
          x={cx}
          y={cy + 13}
          textAnchor="middle"
          fill={colors.muted}
          fontSize="10"
          fontFamily="Inter, sans-serif"
        >
          {data.y_label}
        </text>
        {slices.slice(0, 8).map((s, idx) => {
          const ly = 34 + idx * 23;
          return (
            <g key={idx}>
              <rect x="340" y={ly - 9} width="10" height="10" rx="2" fill={s.color} />
              <text
                x="358"
                y={ly}
                fill={colors.text}
                fontSize="11"
                fontFamily="JetBrains Mono, monospace"
              >
                {s.label.length > 18 ? `${s.label.slice(0, 17)}…` : s.label}
              </text>
              <text
                x="605"
                y={ly}
                textAnchor="end"
                fill={colors.muted}
                fontSize="10.5"
                fontFamily="JetBrains Mono, monospace"
              >
                {s.pct}%
              </text>
            </g>
          );
        })}
      </svg>
    );
  }

  // 7. CORRELATION HEATMAP (Diverging Sky Blue (+) <-> Rose (-))
  if (chartType === 'correlation_heatmap') {
    const cols = data.columns || [];
    const matrix = data.matrix || [];
    if (cols.length < 2) {
      return (
        <EmptyChart
          message="Need at least 2 numerical columns for correlation heatmap."
          colors={colors}
          heightClass={heightClass}
        />
      );
    }
    const padL = 120;
    const padT = 30;
    const size = Math.min(185, 360) / cols.length;

    return (
      <svg
        ref={svgRef}
        viewBox="0 0 640 240"
        preserveAspectRatio="xMidYMid meet"
        className={`w-full ${heightClass} block`}
      >
        <rect x="0" y="0" width="640" height="240" fill={colors.bg} />
        {cols.map((col, idx) => (
          <g key={col}>
            <text
              x={padL - 8}
              y={padT + idx * size + size / 2 + 3.5}
              textAnchor="end"
              fill={colors.muted}
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              {col.length > 14 ? `${col.slice(0, 13)}…` : col}
            </text>
            <text
              x={padL + idx * size + size / 2}
              y={padT - 8}
              textAnchor="middle"
              fill={colors.muted}
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              {col.length > 8 ? `${col.slice(0, 7)}…` : col}
            </text>
          </g>
        ))}
        {matrix.map((row, rIdx) =>
          row.map((val, cIdx) => {
            const absV = Math.abs(val);
            const fill =
              val >= 0
                ? `rgba(2, 132, 199, ${0.12 + absV * 0.84})`
                : `rgba(225, 29, 72, ${0.12 + absV * 0.78})`;
            return (
              <g key={`${rIdx}-${cIdx}`}>
                <rect
                  x={padL + cIdx * size + 1}
                  y={padT + rIdx * size + 1}
                  width={size - 2}
                  height={size - 2}
                  rx="2"
                  fill={fill}
                >
                  <title>{`${cols[rIdx]} × ${cols[cIdx]}: r = ${val}`}</title>
                </rect>
                {size >= 28 && (
                  <text
                    x={padL + cIdx * size + size / 2}
                    y={padT + rIdx * size + size / 2 + 3.5}
                    textAnchor="middle"
                    fill={absV > 0.55 ? '#FFFFFF' : colors.text}
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {val}
                  </text>
                )}
              </g>
            );
          })
        )}
        <text
          x="520"
          y="80"
          fill={colors.sky}
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          +1.0 Positive
        </text>
        <text
          x="520"
          y="102"
          fill={colors.rose}
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
        >
          -1.0 Negative
        </text>
      </svg>
    );
  }

  // 8. MISSING VALUE HEATMAP (Emerald 0% -> Rose 100%)
  if (chartType === 'missing_heatmap') {
    const cols = data.columns || [];
    const buckets = data.buckets || [];
    if (cols.length === 0 || buckets.length === 0) {
      return (
        <EmptyChart
          message="No data available for missingness heatmap."
          colors={colors}
          heightClass={heightClass}
        />
      );
    }
    const padL = 90;
    const padT = 30;
    const cellW = Math.min(46, (640 - padL - 20) / cols.length);
    const cellH = Math.min(20, (240 - padT - 20) / buckets.length);

    return (
      <svg
        ref={svgRef}
        viewBox="0 0 640 240"
        preserveAspectRatio="xMidYMid meet"
        className={`w-full ${heightClass} block`}
      >
        <rect x="0" y="0" width="640" height="240" fill={colors.bg} />
        {cols.map((col, cIdx) => (
          <text
            key={col}
            x={padL + cIdx * cellW + cellW / 2}
            y={padT - 8}
            textAnchor="middle"
            fill={colors.muted}
            fontSize="9.5"
            fontFamily="JetBrains Mono, monospace"
          >
            {col.length > 7 ? `${col.slice(0, 6)}…` : col}
          </text>
        ))}
        {buckets.map((bucket, rIdx) => (
          <g key={bucket.label}>
            <text
              x={padL - 8}
              y={padT + rIdx * cellH + cellH / 2 + 3.5}
              textAnchor="end"
              fill={colors.muted}
              fontSize="9.5"
              fontFamily="JetBrains Mono, monospace"
            >
              {bucket.label}
            </text>
            {bucket.values.map((pct, cIdx) => {
              const fill =
                pct === 0
                  ? colors.grid
                  : `rgba(225, 29, 72, ${0.28 + (pct / 100) * 0.72})`;
              return (
                <rect
                  key={`${rIdx}-${cIdx}`}
                  x={padL + cIdx * cellW + 1}
                  y={padT + rIdx * cellH + 1}
                  width={cellW - 2}
                  height={cellH - 2}
                  rx="2"
                  fill={fill}
                >
                  <title>{`${bucket.label} • ${cols[cIdx]}: ${pct}% missing`}</title>
                </rect>
              );
            })}
          </g>
        ))}
      </svg>
    );
  }

  return (
    <EmptyChart
      message="Unsupported chart type."
      colors={colors}
      heightClass={heightClass}
    />
  );
}

export default VizCharts;
