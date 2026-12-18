// Leitor mínimo de .xlsx, sem biblioteca: o arquivo é um zip de XMLs, e o navegador
// (e o Node) já descompactam sozinhos (DecompressionStream). Lê só valores: texto,
// número e o resultado guardado das fórmulas. Formatação, mesclagem e estilos são ignorados.

const dec = new TextDecoder('utf-8')

/** Índice do zip: nome do arquivo → onde está e como está comprimido. */
function indiceDoZip(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  // O "fim do diretório central" fica nos últimos 22 bytes (+ comentário opcional de até 64 KB).
  let fim = -1
  if (bytes.length < 22) throw new Error('Este arquivo não é um Excel (.xlsx) válido.')
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) {
    if (v.getUint32(i, true) === 0x06054b50) { fim = i; break }
  }
  if (fim < 0) throw new Error('Este arquivo não é um Excel (.xlsx) válido.')
  const total = v.getUint16(fim + 10, true)
  let p = v.getUint32(fim + 16, true)
  const arquivos = new Map()
  for (let n = 0; n < total; n++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw new Error('Arquivo Excel corrompido.')
    const metodo = v.getUint16(p + 10, true)
    const tamanho = v.getUint32(p + 20, true)
    const lenNome = v.getUint16(p + 28, true), lenExtra = v.getUint16(p + 30, true), lenComent = v.getUint16(p + 32, true)
    const local = v.getUint32(p + 42, true)
    const nome = dec.decode(bytes.subarray(p + 46, p + 46 + lenNome))
    arquivos.set(nome, { metodo, tamanho, local })
    p += 46 + lenNome + lenExtra + lenComent
  }
  return { v, arquivos }
}

async function abrir(bytes, zip, nome) {
  const a = zip.arquivos.get(nome)
  if (!a) return null
  const ini = a.local + 30 + zip.v.getUint16(a.local + 26, true) + zip.v.getUint16(a.local + 28, true)
  const dados = bytes.subarray(ini, ini + a.tamanho)
  if (a.metodo === 0) return dec.decode(dados)
  if (a.metodo !== 8) throw new Error('Compressão do Excel não suportada.')
  const fluxo = new Blob([dados]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return dec.decode(await new Response(fluxo).arrayBuffer())
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const desescapar = (s) => s.replace(/&(#x?[0-9a-fA-F]+|\w+);/g, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e] ?? m)
const atributo = (tag, nome) => tag.match(new RegExp(`\\s${nome}="([^"]*)"`))?.[1]
/** Todo o texto de um trecho (<t> soltos ou em vários "runs" de formatação). */
const textoDe = (xml) => desescapar([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''))

function coluna(ref) {
  let n = 0
  for (const ch of ref.match(/^[A-Z]+/)[0]) n = n * 26 + ch.charCodeAt(0) - 64
  return n - 1
}

/**
 * Abre o .xlsx. Devolve os nomes das abas e `linhas(nome, limite)`, que lê uma aba
 * como matriz de valores (linha 1 do Excel = índice 0). `limite` lê só as primeiras linhas.
 */
export async function abrirXlsx(entrada) {
  const bytes = entrada instanceof Uint8Array ? entrada : new Uint8Array(entrada)
  const zip = indiceDoZip(bytes)
  const livro = await abrir(bytes, zip, 'xl/workbook.xml')
  if (!livro) throw new Error('Este arquivo não é um Excel (.xlsx) válido.')
  const rels = (await abrir(bytes, zip, 'xl/_rels/workbook.xml.rels')) ?? ''
  const alvo = new Map([...rels.matchAll(/<Relationship\b[^>]*>/g)].map(([t]) => [atributo(t, 'Id'), atributo(t, 'Target')]))
  const abas = [...livro.matchAll(/<sheet\b[^>]*>/g)].map(([t]) => {
    const destino = alvo.get(atributo(t, 'r:id')) ?? ''
    return { nome: desescapar(atributo(t, 'name') ?? ''), caminho: destino.startsWith('/') ? destino.slice(1) : `xl/${destino.replace(/^\.\//, '')}` }
  })
  let textos = null
  async function compartilhados() {
    if (!textos) {
      const xml = (await abrir(bytes, zip, 'xl/sharedStrings.xml')) ?? ''
      // <si/> (texto vazio) também conta: pular ele deslocaria todos os índices seguintes.
      textos = [...xml.matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map((m) => textoDe(m[1] ?? ''))
    }
    return textos
  }
  async function linhas(nome, limite = Infinity) {
    const aba = abas.find((a) => a.nome === nome)
    if (!aba) throw new Error(`Aba "${nome}" não encontrada.`)
    let xml = (await abrir(bytes, zip, aba.caminho)) ?? ''
    if (limite !== Infinity) {
      // Corta o texto depois da linha `limite`: abrir só o começo de uma aba enorme.
      let pos = 0
      for (let n = 0; n < limite && pos >= 0; n++) { pos = xml.indexOf('</row>', pos); if (pos >= 0) pos += 6 }
      if (pos > 0) xml = xml.slice(0, pos)
    }
    const ss = await compartilhados()
    const saida = []
    // Linha vazia pode vir como <row r="5"/> (Excel grava assim quando a altura foi mudada),
    // e o atributo r é opcional: sem ele, é a linha seguinte à anterior.
    let anterior = -1
    for (const [, attrs, corpo = ''] of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
      const r = atributo(attrs, 'r') ? Number(atributo(attrs, 'r')) - 1 : anterior + 1
      anterior = r
      if (r >= limite) break
      const linha = []
      for (const [, cattrs, conteudo = ''] of corpo.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = atributo(cattrs, 'r')
        const tipo = atributo(cattrs, 't')
        const bruto = conteudo.match(/<v>([\s\S]*?)<\/v>/)?.[1]
        let valor = null
        if (tipo === 's') valor = bruto === undefined ? null : ss[Number(bruto)] ?? null
        else if (tipo === 'inlineStr') valor = textoDe(conteudo)
        else if (tipo === 'str') valor = bruto === undefined ? null : desescapar(bruto)
        else if (tipo === 'b') valor = bruto === '1'
        else if (tipo === 'e') valor = null // erro de fórmula (#REF!, #N/D) vale como vazio
        else if (bruto !== undefined) valor = Number(bruto)
        linha[ref ? coluna(ref) : linha.length] = valor
      }
      saida[r] = Array.from(linha, (x) => x ?? null)
    }
    return Array.from(saida, (x) => x ?? [])
  }
  return { abas: abas.map((a) => a.nome), linhas }
}
