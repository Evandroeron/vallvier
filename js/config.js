// Dados do clube.
// Avisos, patrocinadores, modalidades, WhatsApp e redes são editados no painel (/painel).
// O que está aqui só aparece se o banco de dados estiver fora do ar.
window.CLUBE = {
  nome: "Vallvier Esporte Club",

  // Endereço e chave pública do banco. A chave pode ficar visível: ela só lê o que é público.
  banco: {
    url: "https://ldtaqveoomspqwicuhrv.supabase.co",
    chave: "sb_publishable_L3Wdws4FieX0IM6d2WsVWg_GLYxcXWA",
  },

  // Só números, com 55 + DDD. Exemplo: "5549999999999"
  whatsapp: "",

  // Frases da barra que corre no topo do site
  avisos: [
    "Criado para ir além.",
    "Mais que um clube. Uma família.",
    "Formando pessoas. Desenvolvendo talentos.",
    "Nove modalidades. Um só Vallvier.",
  ],

  // Barras de patrocinadores. Coloque o logo na pasta img/parceiros.
  // "site" é opcional: com o endereço preenchido, o logo vira um link.
  parceiros: {
    master: [
      { nome: "Montivelli", logo: "img/parceiros/montivelli.webp", site: "https://montivelli.com.br/" },
    ],
    apoiadores: [],
    oficiais: [
      { nome: "Instituto Harmonizze", logo: "img/parceiros/harmonizze.webp", site: "https://institutoharmonizze.com/" },
      { nome: "Minha Entrada", logo: "img/parceiros/minhaentrada.webp", site: "https://minhaentrada.com.br/" },
      { nome: "Brandigno", logo: "img/parceiros/brandigno.webp", site: "https://lp.brandigno.com.br/crie-identidade-visual" },
      { nome: "Maciel Serviços Contábeis", logo: "img/parceiros/maciel.webp", site: "" },
      { nome: "Meu Escritório Workstation", logo: "img/parceiros/meu-escritorio.webp", site: "" },
    ],
  },

  // Endereço completo de cada rede. O que ficar vazio não aparece no site.
  redes: {
    Instagram: "https://www.instagram.com/vallvier",
    Facebook: "https://www.facebook.com/share/1EvfZEmEQc/",
    YouTube: "",
    TikTok: "",
  },
};
