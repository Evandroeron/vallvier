// Página com todos os patrocinadores, separados por tipo
(function () {
  const clube = window.CLUBE;
  const { ler, usarConfiguracoes, separarPorTipo, blocoApoio, montarBarras, montarRedes } = window.SITE;

  async function carregar() {
    const [[config], patrocinadores] = await Promise.all([
      ler("configuracoes?select=*"),
      ler("patrocinadores?select=*,patrocinador_modalidades(modalidades(nome))&order=ordem,id"),
    ]);
    usarConfiguracoes(config);
    clube.parceiros = separarPorTipo(patrocinadores);
  }

  function montar() {
    const bloco = blocoApoio(clube.parceiros, ["master", "oficiais", "modalidades", "apoiadores"]);
    bloco.classList.add("apoio-pagina");
    document.querySelector(".listas").replaceChildren(bloco);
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
