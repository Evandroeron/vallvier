// Páginas só de texto: carregam a barra de avisos, as redes e o próximo jogo
(function () {
  const { ler, usarConfiguracoes, montarBarras, montarRedes, montarComuns } = window.SITE;

  ler("configuracoes?select=*")
    .then(([config]) => usarConfiguracoes(config))
    .catch((erro) => console.warn("Usando o conteúdo de config.js:", erro.message))
    .finally(() => {
      montarBarras();
      montarRedes();
      montarComuns();
    });
})();
