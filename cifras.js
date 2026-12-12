// Busca de cifras para as músicas que estão SEM conteúdo.
// Fontes, nesta ordem: Cifra Club -> Banana Cifras -> cifras.com.br.
// REGRA: só preenche "conteudo" vazio; nunca substitui o que já existe.
// Todos os acessos passam pelo proxy local /cifra (nenhum site envia CORS).

// ---------- utilidades ----------
function decodeEntitiesCifra(s){
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function ehLinhaTabCifra(t){
  if(!t || !t.trim()) return false;
  const s = t.trim();
  // "Parte 1" / "Parte 2" (paginação)
  if(/^parte \d+(\s*de\s*\d+)?$/i.test(s)) return true;
  // tab com cabeçalho de corda: "E|---", "E |---", "b|---", "G!----", "e-----"
  if(/^[a-gA-G]\s*[|!]/.test(s) && /[-|_]{4,}/.test(s.slice(2))) return true;
  if(/^[a-gA-G]\s*-{5,}/.test(s)) return true;
  // régua / linha de tab: símbolos + dígitos (e hammer-on "0h2") e NENHUMA
  // palavra de verdade — letra de música sempre tem palavras.
  if(s.length >= 12 && /[-|_\\/]{4,}/.test(s)){
    const semHammer = s.replace(/\d*[hp]\d+/g, '');   // "0h2" -> ""
    if(!/[a-zA-ZÀ-ÿ]{2,}/.test(semHammer)) return true;
  }
  return false;
}

// Linha com letra + tab no fim ("Pra te encontrar    e|-----"): corta só a tab.
function cortaTabDaLinha(l){
  const m = l.match(/\s+[a-gA-G]\s*\|[-\d\s|./\\]{10,}/);
  if(m && m.index > 0) return l.slice(0, m.index).replace(/\s+$/, '');
  return l;
}

function ehMarcadorCifra(t){ const m = t.match(/^\s*(\[[^\]]+\])\s*$/); return m ? m[1] : null; }

function marcIniciaRemocaoCifra(m){ return /^\s*\[(Tab|Solo|Dedilhado)\b/i.test(m); }

function ehTokenAcordeCifra(tok){
  let s = tok;
  s = s.replace(/[A-G][#b]?/g, '');
  s = s.replace(/(?:m|maj|min|dim|aug|sus|add|alt|sec|rel)/g, '');
  s = s.replace(/[\d\/°º()]/g, '');
  return s === '';
}

function ehAcordeCifra(l){
  if(!l || !l.trim()) return false;
  if(!/[A-G]/.test(l)) return false;
  const toks = l.trim().split(/\s+/);
  return toks.length > 0 && toks.every(ehTokenAcordeCifra);
}

function ehLetraCifra(l){
  if(!l || !l.trim()) return false;
  if(ehMarcadorCifra(l) !== null) return false;
  if(ehRemocaoCifra(l)) return false;
  if(ehLinhaTabCifra(l)) return false;
  if(ehAcordeCifra(l)) return false;
  return true;
}

// Marcador de remoção que não está sozinho na linha: "[Solo 1] Bm7 C#m7",
// "Solo: G7", "<-- 2a. parte". Não é letra — é seção de solo/tab ou anotação.
function ehRemocaoCifra(l){
  const t = (l || '').trim();
  if(!t) return false;
  return /^\[(?:Tab|Solo|Dedilhado)\b[^\]]*\]\s*\S/i.test(t) ||
    /^\s*(?:Solo|Tab|Tablatura|Dedilhado)\s*:/i.test(t) ||
    /^<--/.test(t);
}

// Linhas de interface / anotações de página ("Ocultar tablatura", "Parte 1",
// "<-- 2a. parte") — não são cifra nem letra.
function ehUILinhaCifra(l){
  const t = (l || '').trim().toLowerCase();
  if(!t) return false;
  return /^(?:ocultar|mostrar|exibir|esconder)\s+tablaturas?$/.test(t) ||
    /^(?:tab|tablatura|tablaturas)$/.test(t) ||
    /^parte \d+(?:\s*de\s*\d+)?$/.test(t) ||
    /^<--/.test(t);
}

// "Solo:" / "Tab:" (sem colchetes) viram marcador padrão [Solo] / [Tab],
// para valer a mesma regra de corte de seção do Cifra Club. Se vêm acordes
// na mesma linha ("Solo: G7" ou "[Solo] Bm E A"), a linha inteira é acorde
// de solo: vira só o marcador, e a rotina de corte remove a seção.
function normalizarMarcadorCifra(l){
  const t = (l || '').trim();
  const m = t.match(/^(Solo|Tab|Tablatura|Dedilhado)\s*:/i);
  if(m) return '[' + m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase() + ']';
  const m2 = t.match(/^\[(Tab|Solo|Dedilhado)\b[^\]]*\]\s*\S/i);
  if(m2) return '[' + m2[1].charAt(0).toUpperCase() + m2[1].slice(1).toLowerCase() + ']';
  return l;
}

// Limpeza comum: corta seções de tab/solo, remove tab solta e acordes órfãos,
// remove marcadores sem conteúdo e normaliza brancos.
function limparLinhasCifra(brutas){
  const linhas = brutas
    .map(l => normalizarMarcadorCifra(l))
    .filter(l => !ehUILinhaCifra(l))
    .map(cortaTabDaLinha);   // "letra    e|----" -> só a letra

  const prox = new Array(linhas.length).fill(-1);
  let ultimo = -1;
  for(let i = linhas.length - 1; i >= 0; i--){
    prox[i] = ultimo;
    if(linhas[i].trim() !== '') ultimo = i;
  }

  const saida = [];
  let removendo = false;
  for(let i = 0; i < linhas.length; i++){
    const l = linhas[i];
    const marc = ehMarcadorCifra(l);

    if(marc !== null){
      if(marcIniciaRemocaoCifra(marc)){ removendo = true; continue; }
      removendo = false;
      saida.push(l);
      continue;
    }

    if(removendo){
      if(ehLetraCifra(l)){ removendo = false; saida.push(l); continue; }
      if(ehAcordeCifra(l)){
        const p = prox[i];
        if(p >= 0 && ehLetraCifra(linhas[p])){ removendo = false; saida.push(l); continue; }
      }
      continue;
    }

    if(ehLinhaTabCifra(l)) continue;
    if(ehAcordeCifra(l)){
      const p = prox[i];
      if(p >= 0 && ehLinhaTabCifra(linhas[p])) continue;
    }
    saida.push(l);
  }

  const finais = [];
  for(let i = 0; i < saida.length; i++){
    const l = saida[i];
    if(ehMarcadorCifra(l) !== null){
      let temConteudo = false;
      for(let j = i + 1; j < saida.length; j++){
        if(ehMarcadorCifra(saida[j]) !== null) break;
        if(saida[j].trim() !== ''){ temConteudo = true; break; }
      }
      if(!temConteudo) continue;
    }
    finais.push(l);
  }

  const out = [];
  for(const l of finais){
    if(l.trim() === '' && out.length > 0 && out[out.length - 1].trim() === '') continue;
    out.push(l);
  }
  while(out.length && out[0].trim() === '') out.shift();
  while(out.length && out[out.length - 1].trim() === '') out.pop();

  return out;
}

// ---------- extrator Cifra Club (versão de impressão) ----------
function extrairCifraCC(html){
  const pres = [...html.matchAll(/<pre[^>]*data-chord-content="true"[^>]*>([\s\S]*?)<\/pre>/g)];
  if(!pres.length) return { texto: '', erro: 'nenhum bloco <pre data-chord-content>' };

  let brutas = [];
  for(const p of pres){
    brutas.push(...p[1].split('\n').map(linha => {
      let s = linha.replace(/<br\s*\/?>/gi, '\n');
      s = s.replace(/<b[^>]*>([\s\S]*?)<\/b>/g, '$1');
      s = s.replace(/<[^>]+>/g, '');
      s = decodeEntitiesCifra(s);
      s = s.replace(/P[áa]gina\s*\d+\s*\/\s*\d+/g, '');
      return s;
    }));
  }
  brutas = brutas.flatMap(x => x.split('\n'));

  const out = limparLinhasCifra(brutas);
  if(!out.length) return { texto: '', erro: 'vazio após limpeza' };
  return { texto: out.join('\n') };
}

// ---------- extrator cifras.com.br ----------
// O <pre> deles não tem \n: acordes ficam em <span data-chord="X">X</span>
// com espaços de alinhamento e as linhas são separadas por CR (U+000D).
function extrairCifraCifrasCom(html){
  const m = html.match(/<pre[^>]*>([\s\S]*?)<\/pre>/);
  if(!m) return { texto: '', erro: 'nenhum <pre> encontrado' };
  let bruto = m[1];

  bruto = bruto.replace(/<span[^>]*data-chord="([^"]*)"[^>]*>[\s\S]*?<\/span>/g, '$1');
  bruto = bruto.replace(/<[^>]+>/g, '');
  bruto = bruto.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  bruto = bruto
    .replace(/&#x([0-9a-fA-F]+);/g, (x, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (x, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");

  const linhas = bruto.split('\n').map(l => l.replace(/\s+$/, ''));
  const out = limparLinhasCifra(linhas);

  if(!out.length) return { texto: '', erro: 'vazio após extração' };
  return { texto: out.join('\n') };
}

// ---------- diagnostico estrutural (sem imprimir letras) ----------
function diagnosticarCifra(texto){
  const linhas = texto.split('\n');
  let acor = 0, letra = 0, marc = 0, vaz = 0, tab = 0;
  for(const l of linhas){
    if(ehMarcadorCifra(l) !== null || ehRemocaoCifra(l)){ marc++; continue; }
    if(l.trim() === ''){ vaz++; continue; }
    if(ehLinhaTabCifra(l)){ tab++; continue; }
    if(ehAcordeCifra(l)) acor++; else letra++;
  }
  return { linhas: linhas.length, acor, letra, marc, vaz, tab };
}

// ---------- acesso via proxy ----------
async function fetchCifra(url){
  const resp = await fetch('/cifra?url=' + encodeURIComponent(url));
  const body = await resp.text();
  return { status: resp.status, body };
}

const normalizeCifra = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function slugLocal(s){
  return normalizeCifra(s)
    .replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-')
    .replace(/-+/g, '-').replace(/^-|-$/g, '');
}

// Versão para comparar títulos/artistas: minúsculas, sem acento e sem pontuação
// (resolve "Space Oddty" vs "Space Oddity" e o backtick em "you`ve").
const normCifra = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

// Similaridade por bigramas (Dice) — tolera erros de digitação.
function bigramDice(a, b){
  a = a.replace(/\s+/g, ''); b = b.replace(/\s+/g, '');
  if(!a.length || !b.length) return 0;
  if(a === b) return 1;
  if(a.length < 2 || b.length < 2) return 0;
  const bg = new Map();
  for(let i = 0; i < a.length - 1; i++){ const g = a.slice(i, i + 2); bg.set(g, (bg.get(g) || 0) + 1); }
  let comum = 0;
  for(let i = 0; i < b.length - 1; i++){
    const g = b.slice(i, i + 2); const c = bg.get(g) || 0;
    if(c > 0){ comum++; bg.set(g, c - 1); }
  }
  return (2 * comum) / (a.length - 1 + b.length - 1);
}

function simArtistaCifra(a, b){
  const na = normCifra(a), nb = normCifra(b);
  if(!na || !nb) return 0;
  if(na === nb) return 1;
  if(na.includes(nb) || nb.includes(na)) return 0.85;
  return bigramDice(na, nb);
}

// Pontuação de um hit — régua da seleção: (título forte E artista compatível)
// OU título quase exato (>= 0.87). Assim "Space Oddty" acha "Space Oddity" e
// "Starway to heaven" acha "Stairway to Heaven", sem pegar música de artista
// errado quando o título também não bate. Serve para comparar consultas.
function melhorPontosCifra(h, musica, interprete){
  const simT = bigramDice(normCifra(musica), normCifra(h.TITULO || ''));
  const art = normCifra(interprete);
  const simA = art ? simArtistaCifra(art, normCifra(h.ARTISTA || '')) : 1;
  const forte = simT >= 0.55 && simA >= 0.5;
  const quaseExato = simT >= 0.87;
  return (forte || quaseExato) ? simT * 2 + simA : -1;
}

// Consultas candidatas: título completo com artista, na ordem invertida,
// só o título, uma versão só com as palavras longas (resolve "you`ve got
// a hide your love away") e uma sem palavras curtas ("é um mexe mexe" ->
// "mexe mexe").
function consultasCifra(musica, interprete){
  const m = normCifra(musica), i = normCifra(interprete);
  const out = [];
  if(m && i){ out.push(`${m} ${i}`); out.push(`${i} ${m}`); }
  if(m) out.push(m);
  const toks = m.split(' ').filter(Boolean);
  const longas = toks.filter(w => w.length >= 4);
  const semPequenas = toks.filter(w => w.length > 2 && !['que','para','com','uma','uns','dos','das','por'].includes(w));
  if(longas.length >= 3 && i) out.push(`${longas.join(' ')} ${i}`);
  if(longas.length >= 3) out.push(longas.join(' '));
  if(semPequenas.length >= 2 && semPequenas.join(' ') !== m){
    out.push(semPequenas.join(' '));
    if(i) out.push(`${semPequenas.join(' ')} ${i}`);
  }
  if(i) out.push(i);
  return [...new Set(out.filter(Boolean))];
}

// Busca a cifra de uma música em todas as fontes, na ordem pedida.
// Retorna { texto, fonte } ou { erro }.
async function buscarCifraMusica(interprete, musica){
  const erros = [];

  // 1) Cifra Club (versão de impressão)
  try{
    const i = slugLocal(interprete);
    const m = slugLocal(musica);
    if(i && m){
      const r = await fetchCifra(`https://www.cifraclub.com.br/${i}/${m}/imprimir.html`);
      if(r.status === 200 && /data-chord-content="true"/.test(r.body)){
        const ext = extrairCifraCC(r.body);
        if(!ext.erro){
          const d = diagnosticarCifra(ext.texto);
          if(d.letra >= 6) return { texto: ext.texto, fonte: 'Cifra Club', d };
          erros.push('Cifra Club: extrato fraco (letra=' + d.letra + ')');
        } else erros.push('Cifra Club: ' + ext.erro);
      } else {
        erros.push('Cifra Club: HTTP ' + r.status + (/data-chord-content/.test(r.body) ? '' : ' (sem cifra)'));
      }
    } else erros.push('Cifra Club: sem intérprete/música');
  }catch(e){ erros.push('Cifra Club: ' + e.message); }

  await new Promise(r => setTimeout(r, 700));

  // 2) Banana Cifras (hoje bloqueado por Cloudflare, mas mantido na ordem)
  try{
    const i = slugLocal(interprete);
    const m = slugLocal(musica);
    if(i && m){
      const r = await fetchCifra(`https://www.bananacifras.com/simplificada/${i.charAt(0)}/${i}/${m}`);
      if(r.status === 200 && r.body.length > 20000 && !/Just a moment|cf_chl/i.test(r.body)){
        const pres = [...r.body.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/g)];
        if(pres.length){
          let bruto = pres.map(p => p[1]).join('\n');
          bruto = bruto.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');
          bruto = decodeEntitiesCifra(bruto);
          const linhas = bruto.split('\n').map(l => l.replace(/\s+$/, '')).filter((l, idx, arr) =>
            !(l.trim() === '' && idx > 0 && arr[idx - 1].trim() === ''));
          const texto = linhas.join('\n').trim();
          const d = diagnosticarCifra(texto);
          if(d.letra >= 6) return { texto, fonte: 'Banana Cifras', d };
          erros.push('Banana: extrato fraco (letra=' + d.letra + ')');
        } else erros.push('Banana: sem <pre>');
      } else {
        erros.push('Banana: HTTP ' + r.status + ' (bloqueado)');
      }
    }
  }catch(e){ erros.push('Banana: ' + e.message); }

  await new Promise(r => setTimeout(r, 700));

  // 3) cifras.com.br (várias consultas -> candidatos -> páginas, com repetição)
  try{
    // reúne os melhores candidatos de todas as consultas (não só o 1º)
    const candidatos = new Map(); // cod_artista/cod_titulo -> {hit, pts}
    for(const q of consultasCifra(musica, interprete)){
      const rBusca = await fetchCifra('https://www.cifras.com.br/api/search?q=' + encodeURIComponent(q));
      if(rBusca.status === 200){
        try{
          const o = JSON.parse(rBusca.body);
          for(const h of (o && o.songs && o.songs.hits) || []){
            if(!h.COD_ARTISTA || !h.COD_TITULO) continue;
            const pts = melhorPontosCifra(h, musica, interprete);
            if(pts < 0) continue;
            const k = h.COD_ARTISTA + '/' + h.COD_TITULO;
            if(!candidatos.has(k) || candidatos.get(k).pts < pts) candidatos.set(k, { hit: h, pts });
          }
        }catch(e){}
      } else erros.push('cifras.com: busca HTTP ' + rBusca.status);
      await new Promise(r => setTimeout(r, 700));
      // já tem um candidato muito bom: não precisa de mais consultas
      if([...candidatos.values()].some(c => c.pts >= 2.8)) break;
    }

    const ordenados = [...candidatos.values()].sort((a, b) => b.pts - a.pts).slice(0, 3);
    if(!ordenados.length) erros.push('cifras.com: música não encontrada na busca');

    for(const { hit } of ordenados){
      await new Promise(r => setTimeout(r, 700));
      // o 403 do Cloudflare é transitório: tenta até 2 vezes
      let rPag = null;
      for(let tent = 0; tent < 2; tent++){
        rPag = await fetchCifra(`https://www.cifras.com.br/cifra/${hit.COD_ARTISTA}/${hit.COD_TITULO}`);
        if(rPag.status !== 403) break;
        await new Promise(r => setTimeout(r, 2500));
      }
      const ehPaginaCifra = rPag.status === 200 && /<pre[\s>]/.test(rPag.body) &&
        !/Just a moment|cf_chl/i.test(rPag.body);
      if(!ehPaginaCifra){
        erros.push(`cifras.com: ${hit.TITULO} -> HTTP ${rPag.status}` +
          (rPag.status === 200 ? ' (sem <pre>: slug inválido)' : ''));
        continue; // tenta o próximo candidato
      }
      const ext = extrairCifraCifrasCom(rPag.body);
      if(ext.erro){ erros.push('cifras.com: ' + ext.erro); continue; }
      const d = diagnosticarCifra(ext.texto);
      if(d.letra >= 6) return { texto: ext.texto, fonte: 'cifras.com.br', d };
      erros.push('cifras.com: extrato fraco (letra=' + d.letra + ')');
    }
  }catch(e){ erros.push('cifras.com: ' + e.message); }

  return { erro: erros.join(' | ') };
}
