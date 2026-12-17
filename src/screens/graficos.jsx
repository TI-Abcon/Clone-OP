// Gráficos simples em SVG (sem biblioteca). Linhas para curvas acumuladas e barras para semanas.
// Cor nunca é a única pista: toda série tem legenda com o nome escrito.

const W = 640
const H = 220
const M = { t: 12, r: 12, b: 28, l: 44 }

function escalaY(max) {
  const topo = max > 0 ? max : 1
  return (v) => M.t + (H - M.t - M.b) * (1 - v / topo)
}

/** series: [{ nome, valores: number[], cor, tracejada }] */
export function GraficoLinhas({ rotulos, series, max, sufixo = '' }) {
  const maior = max ?? Math.max(1, ...series.flatMap((s) => s.valores.filter((v) => v !== null)))
  const y = escalaY(maior)
  const passo = rotulos.length > 1 ? (W - M.l - M.r) / (rotulos.length - 1) : 0
  const x = (i) => M.l + i * passo
  const marcas = [0, 0.25, 0.5, 0.75, 1].map((f) => f * maior)
  return (
    <figure className="stack-1" style={{ margin: 0 }}>
      <svg className="grafico" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={series.map((s) => s.nome).join(' e ')}>
        {marcas.map((v) => (
          <g key={v}><line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke="var(--border)" /><text x={M.l - 6} y={y(v) + 4} textAnchor="end">{Math.round(v)}{sufixo}</text></g>
        ))}
        {rotulos.map((r, i) => (i % Math.ceil(rotulos.length / 12) === 0) && <text key={r + i} x={x(i)} y={H - 8} textAnchor="middle">{r}</text>)}
        {series.map((s) => {
          const pts = s.valores.map((v, i) => (v === null ? null : `${x(i)},${y(v)}`)).filter(Boolean)
          return (
            <g key={s.nome}>
              <polyline fill="none" stroke={s.cor} strokeWidth="2.5" strokeDasharray={s.tracejada ? '6 4' : undefined} points={pts.join(' ')} />
              {s.valores.map((v, i) => v !== null && <circle key={i} cx={x(i)} cy={y(v)} r="3" fill={s.cor}><title>{`${s.nome} ${rotulos[i]}: ${v.toFixed(1)}${sufixo}`}</title></circle>)}
            </g>
          )
        })}
      </svg>
      <figcaption className="legenda">
        {series.map((s) => <span key={s.nome}><span className="amostra" style={{ background: s.cor }} />{s.nome}</span>)}
      </figcaption>
    </figure>
  )
}

/** Barras agrupadas: grupos [{ rotulo, valores: number[] }], series [{ nome, cor }]. */
export function GraficoBarras({ grupos, series, formatar = (v) => String(v) }) {
  const maior = Math.max(1, ...grupos.flatMap((g) => g.valores))
  const y = escalaY(maior)
  const largGrupo = (W - M.l - M.r) / Math.max(1, grupos.length)
  const largBarra = Math.min(36, (largGrupo - 16) / series.length)
  return (
    <figure className="stack-1" style={{ margin: 0 }}>
      <svg className="grafico" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={series.map((s) => s.nome).join(' e ')}>
        <line x1={M.l} x2={W - M.r} y1={y(0)} y2={y(0)} stroke="var(--border-strong)" />
        {grupos.map((g, gi) => (
          <g key={g.rotulo}>
            {g.valores.map((v, si) => {
              const x0 = M.l + gi * largGrupo + (largGrupo - largBarra * series.length) / 2 + si * largBarra
              return <rect key={si} x={x0} y={y(v)} width={largBarra - 3} height={y(0) - y(v)} fill={series[si].cor} rx="2"><title>{`${series[si].nome} ${g.rotulo}: ${formatar(v)}`}</title></rect>
            })}
            <text x={M.l + gi * largGrupo + largGrupo / 2} y={H - 8} textAnchor="middle">{g.rotulo}</text>
          </g>
        ))}
      </svg>
      <figcaption className="legenda">
        {series.map((s) => <span key={s.nome}><span className="amostra" style={{ background: s.cor }} />{s.nome}</span>)}
      </figcaption>
    </figure>
  )
}
