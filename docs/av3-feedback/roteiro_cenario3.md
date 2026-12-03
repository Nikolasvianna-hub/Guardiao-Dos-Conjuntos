# Cenário 3: avaliação por professores do Ensino Médio

Questionário (contextualização, identificação e avaliação de enredo, conteúdo e usabilidade): documento compartilhado da equipe. Aplicar a **pelo menos 3 professores**.

## Antes da avaliação (versão testada)

Atualização no estilo Magic Touch, mantendo as 6 fases:

- Um traço estoura **todos** os balões com aquela resposta (MULTI x2, x3 multiplica os pontos).
- Balões mágicos a cada 5 inimigos: ❄ gelo (congela 4 s), ⚡ raio (estoura o mais baixo), ❤ vida (+1 coração). Também pedem um símbolo do glossário.
- Moeda voa até o placar a cada inimigo; o balão pisca em vermelho perto da linha de defesa.
- Botão AVALIAR no menu: preencha `FEEDBACK_URL` em `src/config.js` com o link do formulário (se usarem Google Forms).

## Roteiro da apresentação (5 a 7 min)

1. **Atividade (30 s):** o jogo, o conteúdo (Teoria dos Conjuntos) e o objetivo do Cenário 3.
2. **Avaliadores (30 s):** nome, escola e disciplina de cada professor.
3. **Como foi aplicado (30 s):** link do jogo, fases jogadas, dispositivo, tempo.
4. **Resultados (2 min):** médias de enredo, conteúdo e usabilidade por professor e no geral; nota geral.
5. **O que disseram (1 min):** os principais comentários positivos e críticas (citações curtas).
6. **O que foi corrigido (1 min 30 s):** tabela problema → correção → antes/depois (print ou demonstração).
7. **Encerramento (30 s):** próximos passos e link/QR code do jogo.

## Respostas

Questionário on-line: [Google Forms](https://docs.google.com/forms/d/e/1FAIpQLSfx4GV-PWeYmVzBF4FjB_NotgQOLEqJnaGVm8aGhzYLbYv0KQ/viewform) (também no botão AVALIAR do jogo). Médias na escala de 1 a 5.

| Avaliador | Escola | Enredo | Conteúdo | Usabilidade | Nota geral |
| --- | --- | --- | --- | --- | --- |
| Professor(a) 1 (Matemática, 2ª série, 15 anos de docência; respondeu em 03/12/2026) | Farias Brito | 4,3 | 4,7 | 3,9 | 8 (recomendaria: sim) |

O questionário foi enviado a 5 professores do Ensino Médio. Só 1 respondeu; os outros 4 ficaram de responder e não retornaram até o prazo.
| Professor(a) 2 | | | | | |
| Professor(a) 3 | | | | | |

## Correções feitas a partir das respostas

| Problema apontado | Quem apontou | Correção | Commit |
| --- | --- | --- | --- |
| "Muito rápido os balões ao descer"; nota 3/5 em "a velocidade dá tempo de pensar" | Professor(a) 1 | Fases 20% mais lentas, aceleração pela metade e opção VELOCIDADE: LENTA (−30%) | PR #13 |
| Nota 4 em "as explicações ajudam a aprender" (e "explicações" foi o que mais gostou) | Professor(a) 1 | Explicação fica 3,2 s na tela (antes 1,8 s); balão que escapa mostra a resposta certa e o porquê | PR #15 |
| Nota 4 em "usaria o jogo como apoio em sala de aula" | Professor(a) 1 | Opção PROFESSOR libera todas as fases | PR #15 |
