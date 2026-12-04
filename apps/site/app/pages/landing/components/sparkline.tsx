const lines = [
  '0,49 15,47 25,50 37,42 47,46 59,38 70,44 83,31 94,38 105,34 116,40 129,27 140,33 151,19 162,25 173,20 185,30 196,22 208,27 220,14 233,23 245,16 260,21',
  '0,49 16,48 30,42 43,43 55,39 68,41 82,34 97,35 111,30 127,32 140,25 155,26 171,19 189,22 206,17 222,18 240,13 260,14',
  '0,49 24,49 25,45 58,45 59,41 87,41 88,36 126,36 127,30 164,30 165,25 204,25 205,19 240,19 241,15 260,15',
  '0,51 24,48 48,54 72,30 96,45 120,40 144,15 168,38 192,28 216,43 240,20 260,32',
]

export default function Sparkline({ color, index = 0 }: { color: string; index?: number }) {
  return (
    <svg className="mt-2 h-11 w-full" viewBox="0 0 260 65" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`lp-fill-${index}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity=".16" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,65 ${lines[index]} 260,65`} fill={`url(#lp-fill-${index})`} />
      <polyline points={lines[index]} fill="none" stroke={color} strokeWidth="1.7" />
    </svg>
  )
}
