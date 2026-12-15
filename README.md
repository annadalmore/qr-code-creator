# Criador de QR Code

Um criador de QR Code simples, em React + TypeScript + Vite, que roda 100% no
navegador — nenhum dado sai do aparelho. Gere QR Codes para vários tipos de
conteúdo, personalize cores e tamanho, adicione um logo no centro e baixe em
PNG ou SVG.

## Tipos de conteúdo

| Tipo | O que o QR Code abre |
| --- | --- |
| URL | Um link (https://...) |
| Texto | Texto livre |
| Wi-Fi | Conecta na rede (SSID, senha, WPA/WEP/Aberta, rede oculta) |
| Contato | Cartão vCard (nome, telefone, e-mail, empresa, site) |
| E-mail | E-mail pronto (para, assunto, corpo) |
| SMS | Mensagem de texto pronta |
| Telefone | Ligação direta |
| WhatsApp | Conversa no WhatsApp (número + mensagem) |
| Localização | Ponto no mapa (latitude, longitude) |
| Evento | Evento para o calendário (título, início, fim, local, descrição) |
| Pix | Pagamento Pix (payload BR Code EMV válido, com CRC16) |
| Bitcoin | Pagamento em BTC (endereço, valor e mensagem opcionais) |

## Personalização

- Cor do QR e cor de fundo
- Tamanho: 256, 512, 1024 ou 2048 px
- Nível de correção de erro: L, M, Q ou H
- Margem
- Logo no centro (upload de imagem; use Q ou H para o QR continuar legível)

O preview é em tempo real. O conteúdo gerado fica visível em "Ver o conteúdo
do QR Code" e o app avisa quando o conteúdo é grande demais para o nível de
correção escolhido.

## Rodar localmente

Pré-requisitos: Node.js 18+ e npm.

```bash
npm install
npm run dev
```

Abra http://localhost:5173 no navegador.

Para gerar a versão de produção:

```bash
npm run build
npm run preview
```

## Subir na Vercel

1. Crie um repositório no GitHub e faça push deste projeto:

```bash
git init
git add .
git commit -m "Criador de QR Code"
git remote add origin https://github.com/SEU-USUARIO/qr-code-creator.git
git push -u origin main
```

2. Na Vercel, clique em **Add New → Project** e importe o repositório.
3. O framework é detectado automaticamente como **Vite**:
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Install Command: `npm install`
4. Clique em **Deploy**. Pronto — o site estará no ar.

Não há backend nem variáveis de ambiente: o projeto é só front-end.
