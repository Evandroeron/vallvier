// Usado por todas as páginas do site: banco de dados, barras rolantes e redes sociais
window.SITE = (function () {
  const clube = window.CLUBE;

  document.querySelectorAll("[data-nome]").forEach((el) => (el.textContent = clube.nome));

  // Conteúdo editado no painel. Se o banco não responder, vale o que está em config.js.
  async function ler(consulta) {
    const r = await fetch(`${clube.banco.url}/rest/v1/${consulta}`, {
      headers: { apikey: clube.banco.chave },
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) throw new Error(`Banco respondeu ${r.status}`);
    return r.json();
  }

  function usarConfiguracoes(config) {
    clube.avisos = config.avisos;
    clube.whatsapp = config.whatsapp;
    clube.redes = {
      Instagram: config.instagram,
      Facebook: config.facebook,
      YouTube: config.youtube,
      TikTok: config.tiktok,
    };
  }

  const separarPorTipo = (patrocinadores) => ({
    master: patrocinadores.filter((p) => p.nivel === "master"),
    oficiais: patrocinadores.filter((p) => p.nivel === "oficial"),
    apoiadores: patrocinadores.filter((p) => p.nivel === "apoiador"),
    modalidades: patrocinadores.filter((p) => p.nivel === "modalidade"),
  });

  // "Tiro esportivo" vira "tiro-esportivo", para usar no endereço
  const apelido = (nome) =>
    nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  // Estátuas em img/modalidades. Modalidade nova, sem estátua própria, usa o leão da tocha.
  const ESTATUAS = ["futebol-de-campo", "futsal", "taekwondo", "boxe", "muay-thai", "jiu-jitsu", "tres-tambores", "tiro-esportivo", "capoeira"];
  function estatua(nome, sizes) {
    const arquivo = ESTATUAS.includes(apelido(nome)) ? apelido(nome) : "leao";
    const img = novo("img");
    img.width = 1200;
    img.height = 1604;
    img.sizes = sizes;
    img.srcset = [640, 1200].map((l) => `img/modalidades/${arquivo}-${l}.webp ${l}w`).join(", ");
    img.src = `img/modalidades/${arquivo}-1200.webp`;
    return img;
  }

  function novo(tag, classe, texto) {
    const el = document.createElement(tag);
    if (classe) el.className = classe;
    if (texto) el.textContent = texto;
    return el;
  }

  // Barras rolantes: avisos e patrocinadores, preenchidos em config.js
  function criarItem(tipo, dado) {
    const li = document.createElement("li");
    if (tipo === "avisos") {
      li.textContent = dado;
      return li;
    }
    const caixa = document.createElement(dado.site ? "a" : "div");
    if (dado.site) {
      caixa.href = dado.site;
      caixa.target = "_blank";
      caixa.rel = "noopener";
    }
    const logo = document.createElement("img");
    logo.src = dado.logo;
    logo.alt = dado.nome;
    caixa.append(logo);
    li.append(caixa);
    return li;
  }

  const TITULOS = {
    master: ["Patrocinador master", "Patrocinadores master"],
    oficiais: ["Patrocinador oficial", "Patrocinadores oficiais"],
    apoiadores: ["Apoiador", "Apoiadores"],
    modalidades: ["Patrocinador de modalidade", "Patrocinadores de modalidades"],
  };
  const montarBarras = () => document.querySelectorAll(".corre").forEach((barra) => {
    const tipo = barra.dataset.corre;
    const dados = tipo === "avisos" ? clube.avisos : clube.parceiros[tipo];
    const bloco = barra.closest(".faixa, .avisos");
    if (!dados.length) {
      bloco.hidden = true;
      return;
    }
    if (tipo !== "avisos") bloco.querySelector("h2").textContent = TITULOS[tipo][dados.length === 1 ? 0 : 1];
    // Com uma ou duas empresas, repetir o logo pareceria defeito: ficam fixas
    if (tipo !== "avisos" && dados.length < 3) {
      const fixos = document.createElement("ul");
      dados.forEach((d) => fixos.append(criarItem(tipo, d)));
      barra.append(fixos);
      bloco.classList.add("fixa");
      bloco.querySelector(".pausa").remove();
      return;
    }
    const trilho = document.createElement("div");
    trilho.className = "trilho";
    barra.append(trilho);

    // Uma lista de verdade e cópias só visuais, até passar da largura da tela.
    // O trilho anda exatamente uma lista e recomeça, sem emenda visível.
    function montar() {
      const lista = document.createElement("ul");
      dados.forEach((d) => lista.append(criarItem(tipo, d)));
      trilho.replaceChildren(lista);
      const largura = lista.getBoundingClientRect().width;
      if (!largura) return;
      const copias = Math.ceil(barra.clientWidth / largura);
      for (let i = 0; i < copias; i++) {
        const copia = lista.cloneNode(true);
        copia.setAttribute("aria-hidden", "true");
        copia.querySelectorAll("a").forEach((a) => (a.tabIndex = -1));
        trilho.append(copia);
      }
      trilho.style.setProperty("--passo", `-${largura}px`);
      trilho.style.animationDuration = `${largura / Number(barra.dataset.ritmo)}s`;
    }
    montar();
    document.fonts.ready.then(montar);
    let larguraTela = barra.clientWidth;
    window.addEventListener("resize", () => {
      if (barra.clientWidth === larguraTela) return;
      larguraTela = barra.clientWidth;
      montar();
    });

    const pausa = bloco.querySelector(".pausa");
    const nome = pausa.getAttribute("aria-label").replace("Pausar ", "");
    pausa.addEventListener("click", () => {
      const parada = bloco.classList.toggle("parada");
      pausa.setAttribute("aria-label", `${parada ? "Continuar" : "Pausar"} ${nome}`);
    });
  });

  // Redes sociais: no contato e no rodapé
  const montarRedes = () => document.querySelectorAll(".redes").forEach((lista) => {
    Object.entries(clube.redes).forEach(([rede, url]) => {
      if (!url) return;
      const li = novo("li");
      const a = novo("a", "", rede);
      a.href = url;
      li.append(a);
      lista.append(li);
    });
    lista.hidden = !lista.children.length;
  });

  return { ler, usarConfiguracoes, separarPorTipo, apelido, estatua, novo, criarItem, montarBarras, montarRedes, TITULOS };
})();
