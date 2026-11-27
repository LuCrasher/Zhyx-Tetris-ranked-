<div align="center">

# 🎮 zhyx tetris

**Tetris clássico, leve e responsivo, direto no navegador.**

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![Sem dependências](https://img.shields.io/badge/depend%C3%AAncias-0-brightgreen)
![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue)

[▶️ Jogar agora]((https://tetris-zhyx.shardweb.app/)) · [🐛 Reportar bug](../../issues) · [💡 Sugerir melhoria](../../issues)

</div>

---

## ✨ Recursos

- 🧩 As 7 peças clássicas (I, O, T, S, Z, J, L)
- 🔄 Rotação, movimentação e queda rápida
- 📏 Eliminação de linhas e pontuação
- 📈 Dificuldade crescente
- 📱 Layout adaptável a desktop ( no momento  )
- ⚡ Zero instalação e zero dependências

## ▶️ Como jogar

```bash

```

Abra o `index.html` no navegador. Pronto!

## 🕹️ Controles

| Ação | Teclado |
|------|---------|
| Mover | ← / → |
| Girar | ↑ |
| Descer | ↓ |
| Queda instantânea | Espaço |

> Em telas de toque, os controles se adaptam ao tamanho da tela.

## 🛠️ Tecnologias

<details open>
<summary><b>HTML5</b></summary>

- Estrutura do jogo em um único arquivo `index.html`
- Elemento `<canvas>` para desenhar o tabuleiro e as peças
- Meta tag `viewport` para o comportamento correto em dispositivos móveis

</details>

<details open>
<summary><b>CSS3</b></summary>

- Layout com **Flexbox** para centralizar e organizar a interface
- Unidades relativas (`%`, `vw`, `vh`, `rem`) e **media queries** para adaptar a telas diferentes
- Estilização do tabuleiro, do placar e dos botões

</details>

<details open>
<summary><b>JavaScript (puro, sem frameworks)</b></summary>

- **Game loop** com `requestAnimationFrame` / temporizador para controlar a queda das peças
- **Matriz 2D** que representa o tabuleiro e cada peça (tetromino)
- **Rotação de peças** por transformação de matriz
- **Detecção de colisão** com as paredes, o chão e as peças já fixadas
- **Eventos de teclado** (`keydown`) para os controles
- Lógica de **limpeza de linhas**, **pontuação** e **níveis**

</details>

## 📁 Estrutura

```
zhyx-tetris/
├── index.html   # HTML, CSS e JS do jogo
├── README.md
└── LICENSE
```

## 🌐 Publicar no GitHub Pages

1. Vá em **Settings → Pages**
2. Em **Source**, escolha a branch `main` e a pasta `/ (root)`
3. Salve e acesse o link gerado

## 🤝 Contribuindo

1. Faça um *fork*
2. Crie uma branch: `git checkout -b minha-melhoria`
3. Commit: `git commit -m "Minha melhoria"`
4. Envie: `git push origin minha-melhoria`
5. Abra um *Pull Request*

## 📄 Licença

Distribuído sob a licença **MIT**.

---

<div align="center">Feito com 💙 por <b>zhyx</b></div>
