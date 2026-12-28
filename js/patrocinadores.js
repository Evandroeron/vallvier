// Página com todos os patrocinadores, separados por tipo
(function () {
  const clube = window.CLUBE;
  const { ler, usarConfiguracoes, separarPorTipo, novo, montarBarras, montarRedes, TITULOS } = window.SITE;

  async function carregar() {
    const [[config], patrocinadores] = await Promise.all([
      ler("configuracoes?select=*"),
      ler("patrocinadores?select=*,patrocinador_modalidades(modalidades(nome))&order=ordem,id"),
    ]);
    usarConfiguracoes(config);
    clube.parceiros = separarPorTipo(patrocinadores);
  }

  function marca(p) {
    const caixa = novo(p.site ? "a" : "div", "marca-empresa");
    if (p.site) {
      caixa.href = p.site;
      caixa.target = "_blank";
      caixa.rel = "noopener";
    }
    const placa = novo("span", "placa");
    const logo = novo("img");
    logo.src = p.logo;
    logo.alt = "";
    placa.append(logo);
    caixa.append(placa, novo("strong", "", p.nome));
    const esportes = (p.patrocinador_modalidades ?? []).map((v) => v.modalidades?.nome).filter(Boolean);
    if (esportes.length) caixa.append(novo("span", "", esportes.join(", ")));
    if (p.site) caixa.append(novo("span", "visitar", "Visitar o site"));
    const li = novo("li");
    li.append(caixa);
    return li;
  }

  function lista(tipo) {
    const empresas = clube.parceiros[tipo] ?? [];
    if (!empresas.length) return [];
    const ul = novo("ul");
    ul.append(...empresas.map(marca));
    return [novo("h2", "", TITULOS[tipo][empresas.length === 1 ? 0 : 1]), ul];
  }

  function montar() {
    document.querySelector(".lista-master").replaceChildren(...lista("master"));
    const secoes = ["oficiais", "modalidades", "apoiadores"].map((tipo) => {
      const secao = novo("section", `lista lista-${tipo}`);
      secao.append(...lista(tipo));
      return secao;
    });
    document.querySelector(".listas").replaceChildren(...secoes.filter((s) => s.children.length));
  }

  carregar()
    .catch((erro) => console.warn("Usando o conteúdo de config.js:", erro.message))
    .finally(() => {
      montar();
      montarBarras();
      montarRedes();
      window.SITE.montarComuns();
    });
})();
