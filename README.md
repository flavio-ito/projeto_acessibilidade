# Rota Clara — aplicativo mobile

Aplicativo **React Native + Expo + TypeScript**, para Android e iOS, com as sete telas da referência visual. A entrada do aplicativo é `index.js`; as telas estão em `App.tsx`, os componentes em `src/ui.tsx` e a navegação em `src/navigation.ts`.

## Visualizar no computador

No terminal desta pasta, execute `npm.cmd run web`. O Expo abrirá o aplicativo no navegador. Se a aba não abrir, acesse o endereço Local mostrado no terminal (normalmente `http://localhost:8081`). O protótipo abre em uma coluna de até 440 px, centralizada no computador. Para testar um tamanho de tela específico, pressione F12 e ative o modo de dispositivo. Encerre o servidor com Ctrl+C.

Essa visualização executa `App.tsx` com React Native Web. Abrir `index.html` diretamente mostra apenas a referência web anterior.

## Executar no celular

As dependências já foram instaladas. Na pasta do projeto, execute:

```powershell
npm.cmd start
```

Instale o **Expo Go** compatível com o SDK 57 e leia o QR code exibido pelo terminal. Computador e celular devem estar na mesma rede Wi-Fi. No iPhone, use a câmera para abrir o QR code; se solicitado pelo Expo Go, entre com a mesma conta Expo no computador (`npx.cmd expo login`) e no celular.

Para reinstalar as dependências em outro computador:

```powershell
npm.cmd ci
```

Em um emulador Android configurado, use `npm.cmd run android`. O simulador iOS requer macOS e Xcode; use `npm run ios` no Mac. No Windows, é possível testar no iPhone físico usando Expo Go.

Referências: [iniciar o Expo](https://docs.expo.dev/get-started/start-developing/) e [configurar o ambiente](https://docs.expo.dev/get-started/set-up-your-environment/).

## Funcionalidades

- Busca com validação de origem e destino. O cenário inicial simula a viagem da Rua Nove de Julho, 2585, até a Portaria Sul da UFSCar em São Carlos.
- Comparação de alternativa, acompanhamento de etapas, atraso e falha de localização.
- Navegação inferior, botão Voltar e suporte ao botão físico Voltar do Android.
- Viagem salva localmente com AsyncStorage e restaurada ao reabrir o aplicativo.
- Áreas seguras para notch e gestos, rolagem, tratamento do teclado, alvos de toque e rótulos para leitores de tela.
- Modais nativos de mapa esquemático, etapas, comparação e ajuda.
- Em **Preferências**, use **Aumentar fonte** e **Diminuir fonte** para ajustar o texto de 100% a 200%, ou ative **Alto contraste**. Os ajustes são salvos no dispositivo.
- No Expo Web, o botão flutuante do **VLibras** oferece tradução de textos para Libras. O widget oficial precisa de conexão à internet. [Documentação do VLibras](https://vlibras.gov.br/doc/widget/installation/webpageintegration.html)

### Cenário de São Carlos

O fluxo começa com uma caminhada até a **Estação Norte (Rodoviária)**. O ponto de embarque urbano aparece como **Rua São Joaquim, 2420** nos itinerários, e o guia estudantil localiza a cobertura no lado inferior do terminal. As linhas **64 com indicação UFSCar USE via Hospital Universitário** e **01 sentido UFSCar Norte** seguem até a parada **UFSCar – Área Sul**, na Avenida do Bosque, antes de prosseguir pelo campus. [Orientações da UFSCar](https://www.ciad.ufscar.br/?page_id=2628) · [Guia estudantil](https://dacomp-ufscar.github.io/GuiaDoBixo/#como-se-locomover) · [Itinerário 64](https://linhas.cittamobi.com.br/maps/transporte_publico-SaoCarlos-PrefeituradeSaoCarlos-64-UFSCar-USEviaH.Universitario-c338c8e7d609.pdf) · [Itinerário 01](https://linhas.cittamobi.com.br/maps/transporte_publico-SaoCarlos-PrefeituradeSaoCarlos-01-UFSCar-Norte-f06812c4d076.pdf)

A caminhada soma cerca de **690 m** nas duas linhas com embarque na Estação Norte. São **550 m** da Rua Nove de Julho, 2585, até o ponto de embarque e **140 m** do desembarque na Área Sul até a Portaria Sul. O desenho no app é um esquema sem escala. [Google Maps do trajeto completo](https://www.google.com/maps/dir/?api=1&origin=Rua%20Nove%20de%20Julho%2C%202585%2C%20S%C3%A3o%20Carlos%20-%20SP&destination=Portaria%20Sul%20UFSCar%20S%C3%A3o%20Carlos&travelmode=transit) · [Google Maps a partir da Estação Norte](https://www.google.com/maps/dir/?api=1&origin=Rua%20S%C3%A3o%20Joaquim%2C%202420%2C%20S%C3%A3o%20Carlos%20-%20SP&destination=Portaria%20Sul%20UFSCar%20S%C3%A3o%20Carlos&travelmode=transit)

A tarifa de R$ 5,25 é a publicada pela operadora para 2026. Os horários, o tempo de viagem, a troca após atraso e a falha de localização são simulados. A busca com outros endereços apresenta o cenário fictício de demonstração. [Tarifa da SOU São Carlos](https://soutransportes.com.br/sao-carlos/)

## Verificações

```powershell
npm.cmd run typecheck
npm.cmd test
npx.cmd expo install --check
npx.cmd expo export --platform all
```

A exportação verifica a geração dos bundles Android e iOS; não gera APK/IPA nem substitui o teste no dispositivo.

A auditoria do npm identificou 22 avisos em dependências da cadeia Expo/React Native (7 moderados e 15 altos). As correções propostas incluem trocar o Expo 57 por Expo 44 e React Native por 0.72, incompatíveis com este projeto; não foi aplicado `npm audit fix --force`. Consulte `npm.cmd audit` antes de preparar uma distribuição de produção.

## Referência web anterior

`index.html`, `styles.css`, `app.js` e `verify.cjs` preservam a versão web anterior para comparação. O Expo executa a aplicação nativa em `App.tsx`, independentemente desses arquivos. A aplicação mobile não utiliza WebView.
