const STORAGE_KEY = 'repertorio_musica_v1';

function persistToStorage(){
  try{
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ MUSICA, REPERTORIOS }));
  }catch(e){}
}

function loadFromStorage(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return;
    const data = JSON.parse(raw);
    if(Array.isArray(data.MUSICA)) MUSICA.splice(0, MUSICA.length, ...data.MUSICA);
    if(Array.isArray(data.REPERTORIOS)) REPERTORIOS.splice(0, REPERTORIOS.length, ...data.REPERTORIOS);
  }catch(e){}
}

async function saveToFile(){
  persistToStorage();
  const content = generateDataJS();
  try{
    await fetch('/save', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ file:'data.js', content })
    });
  }catch(e){}
}

loadFromStorage();

function slugCifra(s){
  return (s || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[^a-z0-9\s-]/g,'')
    .replace(/\s+/g,'-')
    .replace(/-+/g,'-')
    .replace(/^-|-$/g,'');
}

function cifraUrl(interprete, musica){
  const i = slugCifra(interprete);
  const m = slugCifra(musica);
  return `https://www.cifraclub.com.br/${i}/${m}/imprimir.html#columns=true&footerChords=false&tabs=false&font=11`;
}

function normalize(s){
  return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
}

function knowClass(c){
  if(!c) return 'know-none';
  const v = c.toLowerCase();
  if(v.includes('mem')) return 'know-memoria';
  if(v.includes('cifra')) return 'know-cifra';
  return 'know-none';
}

function generateDataJS(){
  const lines = ['const MUSICA ='];
  lines.push('[');
  MUSICA.forEach((s, i) => {
    const comma = i < MUSICA.length - 1 ? ',' : '';
    lines.push('   {');
    lines.push(`      "id":${s.id},`);
    lines.push(`      "musica":${JSON.stringify(s.musica)},`);
    lines.push(`      "genero":${JSON.stringify(s.genero)},`);
    lines.push(`      "genero2":${JSON.stringify(s.genero2)},`);
    lines.push(`      "tipo":${JSON.stringify(s.tipo)},`);
    lines.push(`      "conhecimento":${JSON.stringify(s.conhecimento)},`);
    lines.push(`      "interprete":${JSON.stringify(s.interprete)},`);
    lines.push(`      "conteudo":${JSON.stringify(s.conteudo)},`);
    lines.push(`      "link":${JSON.stringify(s.link || '')},`);
    lines.push(`      "linkKaraoke":${JSON.stringify(s.linkKaraoke || '')}`);
    lines.push(`   }${comma}`);
  });
  lines.push('];');
  lines.push('');
  lines.push('const REPERTORIOS =');
  lines.push('[');
  REPERTORIOS.forEach((r, i) => {
    const comma = i < REPERTORIOS.length - 1 ? ',' : '';
    lines.push('   {');
    lines.push(`      "id":${r.id},`);
    lines.push(`      "nome":${JSON.stringify(r.nome)},`);
    lines.push(`      "musicas":${JSON.stringify(r.musicas)},`);
    lines.push(`      "link":${JSON.stringify(r.link || '')}`);
    lines.push(`   }${comma}`);
  });
  lines.push('];');
  return lines.join('\n');
}

// ========== SongFilters ==========
class SongFilters {
  constructor(options = {}){
    this.data = options.data || MUSICA;
    this.repertorios = options.repertorios || REPERTORIOS;
    this.onFilter = options.onFilter || (() => {});

    this.state = {
      search: '',
      genero: new Set(),
      genero2: new Set(),
      tipo: new Set(),
      interprete: '',
      repertorio: '',
      karaoke: false
    };

    this.palette = ['#16322D','#9A3B3B','#3E6B5C','#B0722F','#4A5A8C','#7A4A6E','#2E6E6B','#8C5A2E','#5C4A8C','#6B7A2E','#8C2E4A'];
  }

  uniqueSorted(key){
    const values = this.data.map(d => d[key]);
    const filled = values.filter(Boolean).sort((a,b)=>a.localeCompare(b,'pt-BR'));
    const hasNull = values.some(v => !v);
    if(hasNull) filled.push('(vazio)');
    return [...new Set(filled)];
  }

  colorFor(name, list){
    const idx = list.indexOf(name);
    return this.palette[idx % this.palette.length];
  }

  buildChips(container, list, key){
    container.innerHTML = '';
    list.forEach(name => {
      const btn = document.createElement('button');
      btn.className = 'chip' + (key === 'tipo' ? ' tipo' : '');
      btn.type = 'button';
      btn.style.setProperty('--chip-color', this.colorFor(name, list));
      if(this.state[key].has(name)) btn.classList.add('active');
      btn.innerHTML = `<span class="dot"></span>${name}`;
      btn.addEventListener('click', () => {
        if(this.state[key].has(name)) this.state[key].delete(name);
        else this.state[key].add(name);
        btn.classList.toggle('active');
        this.onFilter();
      });
      container.appendChild(btn);
    });
  }

  buildSelect(select, list, placeholder, selected){
    const prev = selected !== undefined ? selected : select.value;
    select.innerHTML = `<option value="">${placeholder}</option>`;
    list.forEach(item => {
      const opt = document.createElement('option');
      if(typeof item === 'string'){
        opt.value = item;
        opt.textContent = item;
      } else {
        opt.value = item.value;
        opt.textContent = item.label;
      }
      select.appendChild(opt);
    });
    select.value = prev;
  }

  rebuild(cfg){
    const generos = this.uniqueSorted('genero');
    const generos2 = this.uniqueSorted('genero2');
    const tipos = this.uniqueSorted('tipo');
    const interpretes = this.uniqueSorted('interprete');

    if(cfg.chipsGenero) this.buildChips(cfg.chipsGenero, generos, 'genero');
    if(cfg.chipsGenero2) this.buildChips(cfg.chipsGenero2, generos2, 'genero2');
    if(cfg.chipsTipo) this.buildChips(cfg.chipsTipo, tipos, 'tipo');

    if(cfg.interpreteSelect){
      this.buildSelect(cfg.interpreteSelect, interpretes, cfg.interpretePlaceholder || 'Todos os intérpretes', this.state.interprete);
      cfg.interpreteSelect.classList.toggle('active', !!this.state.interprete);
    }

    if(cfg.repertorioSelect){
      const repoItems = this.repertorios.map(r => ({ value: r.id, label: r.nome + ' (' + r.musicas.length + ')' }));
      this.buildSelect(cfg.repertorioSelect, repoItems, cfg.repertorioPlaceholder || 'Todos os repertórios', this.state.repertorio);
      cfg.repertorioSelect.classList.toggle('active', !!this.state.repertorio);
    }

    if(cfg.datalists){
      if(cfg.datalists.genero) cfg.datalists.genero.innerHTML = generos.map(g => `<option value="${g}">`).join('');
      if(cfg.datalists.genero2) cfg.datalists.genero2.innerHTML = generos2.map(g => `<option value="${g}">`).join('');
      if(cfg.datalists.tipo) cfg.datalists.tipo.innerHTML = tipos.map(t => `<option value="${t}">`).join('');
      if(cfg.datalists.interprete) cfg.datalists.interprete.innerHTML = interpretes.map(i => `<option value="${i}">`).join('');
    }

    return { generos, generos2, tipos, interpretes };
  }

  matches(d){
    if(this.state.genero.size){
      const match = this.state.genero.has(d.genero) || (this.state.genero.has('(vazio)') && !d.genero);
      if(!match) return false;
    }
    if(this.state.genero2.size){
      const match = this.state.genero2.has(d.genero2) || (this.state.genero2.has('(vazio)') && !d.genero2);
      if(!match) return false;
    }
    if(this.state.tipo.size){
      const match = this.state.tipo.has(d.tipo) || (this.state.tipo.has('(vazio)') && !d.tipo);
      if(!match) return false;
    }
    if(this.state.interprete && d.interprete !== this.state.interprete) return false;
    if(this.state.karaoke && !d.linkKaraoke) return false;
    if(this.state.repertorio){
      const repo = this.repertorios.find(r => r.id === parseInt(this.state.repertorio));
      if(repo && !repo.musicas.includes(d.id)) return false;
    }
    if(this.state.search){
      const q = normalize(this.state.search);
      const hay = normalize(d.musica + ' ' + (d.interprete||''));
      if(!hay.includes(q)) return false;
    }
    return true;
  }

  getFiltered(){
    return this.data.filter(d => this.matches(d)).sort((a,b)=>a.musica.localeCompare(b.musica,'pt-BR'));
  }

  setClear(key){
    if(key === 'interprete'){
      this.state.interprete = '';
    } else if(key === 'repertorio'){
      this.state.repertorio = '';
    } else if(this.state[key] instanceof Set){
      this.state[key].clear();
    }
  }

  clearAll(){
    this.state.search = '';
    this.state.genero.clear();
    this.state.genero2.clear();
    this.state.tipo.clear();
    this.state.interprete = '';
    this.state.repertorio = '';
    this.state.karaoke = false;
  }
}

const PALETTE_GENERO = ['#16322D','#9A3B3B','#3E6B5C','#B0722F','#4A5A8C','#7A4A6E','#2E6E6B','#8C5A2E','#5C4A8C','#6B7A2E','#8C2E4A'];
