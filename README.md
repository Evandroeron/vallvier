# Site do Vallvier Esporte Club

Site estático, sem instalação: basta abrir `index.html` no navegador. O painel precisa estar em uma hospedagem.

## Painel

Em `/painel/`, com e-mail e senha: jogos e eventos (o banner abaixo da abertura, que só aparece quando há algo marcado e some quando termina), barra do topo, patrocinadores, modalidades e equipes, WhatsApp e redes sociais. Cada patrocinador tem entrada, saída e dias de carência: depois da carência, o banco deixa de mostrá-lo no site (função `private.vigente`). As mudanças aparecem no site assim que a página é recarregada.

Os dados ficam no projeto "Vallvier" do Supabase. A estrutura das tabelas e as regras de acesso estão nas migrações `painel_do_clube`, `vigencia_dos_patrocinadores` e `jogos_e_eventos`, no histórico do próprio projeto. Só quem está em `private.administradores` consegue alterar algo; a chave em `js/config.js` é pública e só lê o que está visível.

Se o banco de dados mudar de endereço, atualize `js/config.js` e a linha `Content-Security-Policy` de `painel/index.html`.

## O que editar nos arquivos

- `js/config.js`: nome do clube e o conteúdo de reserva, usado só se o banco estiver fora do ar.
- `modalidades.html`: a página das modalidades e equipes, que também vêm do painel.
- `patrocinadores.html`: a página com todos os patrocinadores; as empresas vêm do painel.
- `index.html`: os demais textos da página. O nome também está no `<title>` e nas descrições do topo.
- `video/`: filme do leão, em MP4 e WebM (o mesmo filme nos dois). A capa é `img/filme-capa.webp`.
- `img/modalidades/`: o leão de cada modalidade, em 640 e 1200 px. O nome do arquivo segue o da modalidade e entra na lista `ESTATUAS` de `js/comum.js`; sem estátua própria, aparece o leão da tocha.
- `img/`: escudo em três tamanhos, ícones e logos iniciais dos patrocinadores.

## Publicar

Depois de mudar CSS ou JS, rode `python3 versionar.py`: ele evita que o celular misture arquivos novos e antigos.

Envie todos os arquivos e pastas para qualquer hospedagem de site estático com HTTPS.

As fontes (Grenze e Hanken Grotesk) são livres; as licenças estão em `fonts/`.
