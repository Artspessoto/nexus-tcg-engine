export const TRANSLATIONS = {
  "pt-BR": {
    menu: {
      title: "TOON CASTLE",
      select_diff: "Selecione a Dificuldade:",
      start: "INICIAR JOGO",
      guide: "GUIA",
      easy: "Fácil",
      medium: "Médio",
      tutorial: "TUTORIAL",
      loading_assets: "Carregando cartas...",
    },
    rotate_overlay: {
      title: "Gire o dispositivo",
      subtitle: "Toon Castle foi feito para ser jogado na horizontal.",
    },
    tutorial: {
      step_1:
        "Bem-vindo ao Toon Castle, desafiante! Antes de você encarar os perigos reais do castelo, vamos conhecer os fundamentos básicos do duelo. Preste atenção aos recursos.",
      step_1b:
        "Caso já conheça as regras, você pode clicar em 'PULAR TUTORIAL' no topo da tela. Para avançar os diálogos a qualquer momento, clique no botão ou aperte ESPAÇO / ENTER no teclado. Vamos começar!",
      step_2:
        "Estes são seus pontos de vida (LP). Se chegar a zero, você perde o duelo!",
      step_3:
        "E aqui está a sua mana/energia disponível para jogar as cartas no campo.",
      step_4:
        "Este é o seu deck. Você possui 20 cartas e compra uma a cada turno. Se suas cartas acabarem, você sofre um 'Deck Out' e perde a partida.",
      step_5:
        "Você inicia o duelo com 5 cartas do seu deck, mas atenção: o limite da sua mão é 6. Para jogar qualquer carta no campo, você precisará pagar com seu custo de mana. Vamos conhecer cada tipo de carta",
      step_5a:
        "Esta é uma Carta de Monstro.\n\nEla possui pontos de Ataque (ATK) e Defesa (DEF), podendo também ter passivas especiais (como Provocar, Perfurante ou Roubo de Vida).\n\nVocê pode invocá-la em Modo de Ataque (face para cima) ou em Modo de Defesa (face para baixo).",
      step_5b:
        "Este é um Monstro de Efeito. Ele é invocado como um monstro normal, mas possui uma habilidade especial — alguns ativam imediatamente ao serem invocados em Ataque, enquanto outros podem ser ativados a partir do turno seguinte.",
      step_5c:
        "Esta é uma Carta Mágica. Elas causam efeito direto no oponente ou em cartas do campo! Podem ser de ativação rápida direto da mão ou ativadas no campo durante a sua Fase Principal (mas nunca na Fase de Batalha).",
      step_5d:
        "Esta é uma Carta Armadilha. Ela não tem ativação rápida. Você precisa baixá-la no campo (com a face para baixo) e só poderá ativá-la no turno seguinte, seja na Fase Principal ou durante a Batalha, para surpreender o oponente!",
      step_6:
        "Agora vamos para o campo de batalha, nele tem os espaços para invocar suas cartas e a zona de cemitério.",
      step_6a:
        "Aqui é onde fica localizado a Zona de Monstros, onde tem um limite de 3 invocações (tanto para monstros comuns quanto de efeito)",
      step_6b:
        "Aqui é a Zona de Feitiços, onde você pode colocar cartas mágicas ou armadilhas, mas atenção: para ativar uma carta mágica da mão, precisa ter um espaço disponível na zona.",
      step_6c:
        "A Zona de Cemitério é onde as cartas usadas e destruídas em combate e/ou por efeito são enviadas.",
      step_7:
        "Este é o seu Controle de Fases. Cada turno é dividido em etapas e você usará este botão para transitar entre elas — com exceção do início do turno.",
      step_7a:
        "Normalmente, o turno começa na Fase de Compra. Nela, o botão fica travado indicando a fase e você compra clicando sobre o seu Deck ou apertando a tecla ESPAÇO.",
      step_7b:
        "Mas atenção: quem começa o Turno 1 não compra carta e não tem Fase de Batalha, indo direto para a Fase Principal! A partir daqui, o botão passa a indicar a sua próxima ação disponível.",
      step_7c:
        "A Fase Principal é o seu momento de preparação para invocar cartas. Note que o botão já exibe a opção de avançar para a Batalha quando você terminar suas jogadas.",
      step_7d:
        "Na Fase de Batalha, seus monstros atacam. Lembrando que atacar é sempre opcional caso prefira manter sua posição defensiva.",
      step_7e:
        "Quando terminar seus ataques ou decidir não batalhar, basta clicar novamente no botão para encerrar a rodada e passar o turno ao oponente.",
      step_8:
        "Agora que você conhece o fluxo, vamos para a prática! Como este é o nosso primeiro turno, estamos na Fase Principal — por isso seu botão já oferece a opção de avançar para a batalha quando terminar.",
      step_8a:
        "Vamos reforçar nossas defesas. Clique e arraste a sua Carta de Monstro até uma das Zonas de Monstro disponíveis no campo para invocá-la.",
      step_9:
        "Excelente! Agora defina a posição de batalha do seu monstro:\n\nAtaque: Face para cima, pronto para lutar.\nDefesa: Face para baixo, protegendo seus LP.\n\nAviso: A posição só poderá ser alterada no seu próximo turno!",
      step_10:
        "Ao invocar a carta, o seu custo de mana é automaticamente deduzido da sua reserva!",
      step_11:
        "Sempre que precisar, você pode clicar sobre qualquer carta no campo para inspecioná-la ou usar suas ações. Clique no seu monstro agora!",
      step_11a:
        "Clique no botão 'DETALHES' para abrir a ficha completa da carta.",
      step_11b:
        "Aqui você pode verificar os pontos de Ataque, Defesa, Descrição e habilidades da carta em detalhes. Feche a janela para continuar.",
      step_12:
        "Agora vamos aprender a usar uma Carta Mágica. Arraste a 'Bola de fogo' da sua mão para a Zona de Magias no campo!",
      step_12a:
        "Clique no botão 'ATIVAR' para conjurar o efeito da carta imediatamente e enviá-la para o Cemitério.",
      step_13:
        "O Cemitério armazena todas as cartas descartadas, destruídas ou mágicas resolvidas. Clique sobre a pilha do Cemitério para interagir.",
      step_13a:
        "Clique no botão 'DETALHES' para abrir o registro do Cemitério e ver a carta mágica recém-utilizada.",
      step_13b:
        "Aqui você pode inspecionar todas as cartas descartadas na partida. Feche a janela para continuar.",
      step_13c:
        "Em partidas reais, você só pode mudar a posição de batalha no turno seguinte e atacar é sempre opcional. Mas como estamos no tutorial, vamos abrir uma exceção para você aprender a lutar: clique no seu monstro e mude-o para Modo de Ataque!",
      step_14:
        "Agora que estamos com o campo preparado, vamos nos preparar para batalhar!",
      step_15: "Clique no botão de Fases para avançar à Fase de Batalha.",
      step_16:
        "O oponente invocou um monstro! Enquanto ele estiver em campo, os Pontos de Vida do adversário estão protegidos.",
      step_16a:
        "Selecione o seu monstro em campo e declare um ataque para destruí-lo!",
      step_16b:
        "Escolha o monstro oponente como alvo para efetuar o ataque! (Dica: use o Botão Direito ou ESC para cancelar uma mira ou ação).",
      step_16c:
        "Com o monstro inimigo destruído, o oponente fica vulnerável a ataques diretos! Mas lembre-se da regra: cada monstro só pode atacar uma vez por turno.",
      step_17:
        "Como não temos outros monstros aptos a atacar neste turno, sua Fase de Batalha terminou. Clique no botão de Fases para encerrar o seu turno.",
      step_18:
        "Treinamento concluído! Você dominou todos os fundamentos do duelo e agora está pronto para encarar os desafios do Toon Castle. Boa sorte!",
      next_btn: "PRÓXIMO",
      finish_btn: "CONCLUIR",
      menu_btn: "VOLTAR AO MENU",
      play_btn: "JOGAR AGORA",
      skip_btn: "PULAR TUTORIAL",
      sections: {
        intro: "INTRODUÇÃO",
        resources: "RECURSOS",
        cards: "TIPOS DE CARTA",
        field: "CAMPO DE BATALHA",
        phases: "FASES DO TURNO",
        practice: "NA PRÁTICA",
        combat: "COMBATE",
        complete: "CONCLUÍDO",
      },
    },
    guide: {
      title: "A ASCENSÃO DA TORRE",
      lore:
        "O Toon Castle não é apenas uma fortaleza; é uma prova de vontade. \n\n" +
        "Dizem que no topo da torre, a realidade se molda aos desejos do vencedor. " +
        "Mas o caminho é guardado por sentinelas que não conhecem a piedade.",
      rules:
        "- Avance andar por andar derrotando os guardiões.\n" +
        "- Suas cartas são o único vínculo com o mundo exterior.\n" +
        "- A derrota significa o retorno ao chão frio da entrada.",
      details:
        "- Cada carta tem Ataque e Defesa.\n• Ganha quem reduzir o HP do oponente a zero.\n• Escolha bem sua dificuldade!",
      footer: "O destino aguarda no topo",
      close: "FECHAR",
    },
    name_scene: {
      title: "Digite seu nome",
      warnings: {
        empty_name: "O nome não pode ficar vazio!",
        too_long_name: "O nome deve ter no máximo {max} letras.",
      },
      confirm: "CONFIRMAR",
      back_to_menu: "VOLTAR AO MENU",
      back: "VOLTAR",
    },
    pause_scene: {
      paused: "PAUSADO",
      resume: "RETOMAR",
      forfeit: "DESISTIR",
      controls_btn: "CONTROLES",
      controls_title: "CONTROLES E ATALHOS",
      controls: [
        "• Clique Esquerdo: Selecionar e interagir",
        "• Arrastar: Jogar cartas da mão",
        "• Botão Direito / ESC: Cancelar mira ou seleção",
        "• ESPAÇO: Comprar carta na Fase de Compra",
        "• ENTER / ESPAÇO: Avançar diálogos",
      ],
      back: "VOLTAR",
    },
    deck_preview: {
      title: "PREPARAÇÃO DE BATALHA",
      subtitle: "Revisando as cartas de {name}",
      cards: "CARTAS",
      start_duel: "INICIAR DUELO",
      labels: {
        all: "TODOS",
        mana: "MANA",
        monster: "MONSTRO",
        effect_monster: "MONSTRO EFEITO",
        spells: "MAGIAS",
        traps: "ARMADILHAS",
      },
    },
    battle_scene: {
      opponent: "OPONENTE",
      draw_notice: "ESPAÇO: COMPRAR CARTA | ARRASTE PARA JOGAR",
      opponent_draw_notice: "FASE DE COMPRA DO OPONENTE",
      draw_phase: "FASE DE COMPRA",
      main_phase: "FASE PRINCIPAL",
      battle_phase: "FASE DE BATALHA",
      turn_ended: "FIM DO TURNO",
      zone_occupied: "ZONA JÁ OCUPADA",
      insufficient_mana: "MANA INSUFICIENTE",
      turn_label: "TURNO",
      graveyard: "CEMITÉRIO",
      revive: "REVIVER",
      win_battle: "VITÓRIA!",
      lose_battle: "DERROTA!",
      battle_buttons: {
        to_battle: "INICIAR BATALHA",
        end_turn: "ENCERRAR TURNO",
        details: "DETALHES",
        active: "ATIVAR",
        set: "BAIXAR",
        attack: "ATACAR",
        change_pos: "MUDAR POS.",
        flip: "VIRAR",
        back_to_menu: "VOLTAR AO MENU",
        surrender: "DESISTIR",
        rematch: "TENTAR NOVAMENTE",
        play_again: "JOGAR NOVAMENTE",
        next_duel: "AVANÇAR",
      },
      game_over: {
        deck_out_win: "O oponente ficou sem cartas!",
        deck_out_lose: "Você ficou sem cartas!",
        summary: "Turnos: {turns}  •  LP Restante: {lp}",
      },
      card_types: {
        MONSTER: "MONSTRO",
        SPELL: "MAGIA",
        TRAP: "ARMADILHA",
        EFFECT_MONSTER: "MONSTRO DE EFEITO",
        EFFECT: "EFEITO",
      },
      combat_notices: {
        select_attack_target: "SELECIONE O ALVO DO ATAQUE",
        invalid_own_card: "VOCÊ NÃO PODE ATACAR SUAS PRÓPRIAS CARTAS!",
        direct_attack: "ATAQUE DIRETO",
      },
      effect_notices: {
        select_target: "SELECIONE O ALVO",
        invalid_target: "ALVO INVÁLIDO",
        no_target_type_found: "ESTE CEMITÉRIO NÃO POSSUI {type}!",
        no_valid_graveyard: "NENHUM ALVO VÁLIDO NO CEMITÉRIO",
        select_graveyard: "SELECIONE UM CEMITÉRIO",
        action_canceled: "AÇÃO CANCELADA",
        field_full: "CAMPO CHEIO!",
        sent_to_graveyard: "MÃO CHEIA! {targetName} FOI AO CEMITÉRIO",
        response_title: "JANELA DE RESPOSTA",
        response_message:
          "Um ataque foi declarado. Deseja ativar um card ou efeito?",
        confirm_btn: "ATIVAR",
        cancel_btn: "NÃO",
        select_valid_response: "SELECIONE UM CARD OU EFEITO PARA ATIVAR",
      },
      coin_flip: {
        title: "CARA OU COROA",
        subtitle: "Escolha um lado para definir quem começa o Turno 1",
        heads: "CARA",
        tails: "COROA",
        flipping: "GIRANDO A MOEDA...",
        player_starts: "VOCÊ COMEÇA!",
        opponent_starts: "OPONENTE COMEÇA!",
      },
    },
    history_log: {
      turn_started: "Turno {turnCount} iniciado por {actor}",
      play_card: "{side} jogou {cardName} em posição de {mode}",
      battle_resolved:
        "{attackerName} atacou {targetName} causando {damage} de dano!",
      direct_attack:
        "{attackerName} atacou diretamente causando {damage} de dano!",
      effect_activated: "Efeito de {cardName} ativado ({effectType})",
    },
    cards: {
      IRON_SENTINEL: {
        name: "Sentinela de Ferro",
        description:
          "Um guardião ancestral com escudo impenetrável.\n\nProvocar: Se revelada, redireciona ataques a aliados para si.",
      },
      ALLIGATOR_WARRIOR: {
        name: "Jacaré Guerreiro",
        description:
          "Um guerreiro incomum com poder anormal.\n\nPerfurante: O dano excedente na Defesa atinge os pontos de vida.",
      },
      KING_KNIGHT: {
        name: "Rei Esqueleto",
        description:
          "Um monarca de um império esquecido.\n\nRoubo de Vida: Restaura os pontos de vida igual ao dano de batalha causado ao oponente.",
      },
      LITTLE_KNIGHT: {
        name: "Cavaleiro Toon",
        description:
          "Montado em seu confiável cavalinho de madeira, treinando para se tornar um paladino lendário.",
      },
      GOBLIN_HORDE: {
        name: "Bando de Goblins",
        description:
          "Pequenos e barulhentos batedores da floresta sombria que compensam o tamanho atacando em bando.",
      },
      RED_DRAGON: {
        name: "Dragão Vermelho",
        description:
          "O terror alado dos picos montanhosos. Busca sempre almoçar oponentes desavisados.",
      },
      APPRENTICE_WIZARD: {
        name: "Aprendiz de Mago",
        description:
          "Ainda está aprendendo a não explodir coisas.\n\nAo Invocar: Compre 1 carta.",
      },
      PIED_PIPER_RAT: {
        name: "Rato Flautista",
        description:
          "Com uma melodia hipnótica ele encanta pequenas criaturas.\n\nAo Invocar: Ao tocar sua flauta, compre 2 cartas.",
      },
      BARD: {
        name: "Bardo Errante",
        description:
          "Suas canções confundem a formação inimiga no campo de batalha.\n\nAo Invocar: Altere a posição de um monstro no campo.",
      },
      PRIESTESS: {
        name: "Clériga da Luz",
        description:
          "Canaliza preces aos céus para curar os feridos.\n\nAo Invocar: Abençoa o jogador restaurando 35 LP.",
      },
      BANDIT_ARCHER: {
        name: "Bandido Arqueiro",
        description:
          "Diz a lenda que ele se inspira em algum 'Wood'.\n\nAo Invocar: Causa 10 de dano direto ao oponente.",
      },
      BABY_DRAGON: {
        name: "Filhote de Dragão",
        description:
          "Solta uma baforada de fogo na empolgação de nascer.\n\nAo Invocar: Causa 20 de dano ao oponente.",
      },
      APPRENTICE_WARRIOR: {
        name: "Escudeiro Treinante",
        description:
          "Destrambelhado, mas distrai o inimigo.\n\nTurno Seguinte: Altere a posição de um monstro no campo.",
      },
      AMAZON_WARRIOR: {
        name: "Amazona",
        description:
          "Guardiã implacável da selva sagrada.\n\nTurno Seguinte: Reduz o ataque de um monstro inimigo em 15 pontos.",
      },
      BOWLER: {
        name: "Batedor",
        description:
          "Pega impulso com seu javali para triturar blindagens.\n\nTurno Seguinte: Reduz a defesa de um monstro inimigo em 20 pontos.",
      },
      DARKNESS_WIZARD: {
        name: "Mago das Trevas",
        description:
          "Canaliza as artes proibidas da necromancia.\n\nTurno Seguinte: Retorne um monstro inimigo do campo para a mão do oponente.",
      },
      VALKYRIE: {
        name: "Valquíria Celestial",
        description:
          "Canaliza a graça dos salões eternos para erguer os caídos.\n\nTurno Seguinte: Escolha um monstro de qualquer cemitério e reviva-o no seu campo.",
      },
      FIRE_BALL: {
        name: "Bola de Fogo",
        description:
          "Chuva incandescente sobre a fortaleza inimiga.\n\nMagia: Causa 30 de dano direto ao oponente.",
      },
      CHANGE_POS: {
        name: "Virada de Jogo",
        description:
          "Uma rajada súbita desestabiliza a postura do alvo.\n\nMagia: Altera a posição de um monstro inimigo no campo.",
      },
      DESTROY_SPELL: {
        name: "Tornado",
        description:
          "Um vendaval arcano varre feitiços da arena.\n\nMagia: Destrói uma carta mágica ou armadilha do oponente.",
      },
      BOOST_ATK: {
        name: "Fúria Implacável",
        description:
          "Chamas rúnicas despertam a força bruta do guerreiro.\n\nMagia: Aumenta o ataque de um monstro em 15 pontos.",
      },
      BOOST_DEF: {
        name: "Escudo",
        description:
          "Um selo dourado reforça a guarda do aliado.\n\nMagia: Aumenta a defesa de um monstro em 15 pontos.",
      },
      REVIVE_SPELL: {
        name: "Reviver Magia",
        description:
          "Um círculo arcano resgata um feitiço já conjurado.\n\nMagia: Restaura uma carta mágica do seu cemitério para sua mão.",
      },
      REVIVE_MONSTER: {
        name: "Reviver Monstro",
        description:
          "A energia do cemitério traz um guerreiro de volta à luta.\n\nMagia: Revive um monstro de qualquer cemitério para o seu campo.",
      },
      NERF_ATK: {
        name: "Memento",
        description:
          "Raízes sombrias drenam o ímpeto da lâmina.\n\nMagia: Reduz o ataque de um monstro em 15 pontos.",
      },
      BOUNCE: {
        name: "Alavanca",
        description:
          "Um portal espelhado puxa o invasor de volta.\n\nMagia: Retorne um monstro inimigo do campo para a mão do oponente.",
      },
      POT_OF_LUCK: {
        name: "Pote da Sorte",
        description:
          "A sorte favorece os audazes.\n\nMagia: Compre 2 cartas.",
      },
      REGEN_FLOWER: {
        name: "Flor da Vida",
        description:
          "Um néctar dourado que restaura suas forças.\n\nMagia: Restaura 40 pontos de vida.",
      },
      MANA_CRYSTAL: {
        name: "Cristal de Mana",
        description:
          "Energia pura canalizada diretamente para o duelo.\n\nMagia: Ganhe 2 de mana.",
      },
      ICE_SHIELD: {
        name: "Escudo de Gelo",
        description:
          "Uma barreira glacial envolve o defensor.\n\nMagia: Aumenta a defesa de um monstro em 30 pontos.",
      },
      ACID_MIST: {
        name: "Névoa Corrosiva",
        description:
          "Vapores ácidos que derretem até a armadura mais espessa.\n\nMagia: Reduz a defesa de um monstro inimigo em 25 pontos.",
      },
      BLAZING_BLADE: {
        name: "Lâmina Flamejante",
        description:
          "Forjada no altar de lava para incendiar o campo.\n\nMagia: Aumenta o ataque de um monstro em 25 pontos.",
      },
      EMERGENCY_DOSE: {
        name: "Dose de Emergência",
        description:
          "A enfermeira jura que é só uma picadinha.\n\nMagia: Restaura 70 pontos de vida.",
      },
      ARCANE_EXORCISM: {
        name: "Exorcismo Arcano",
        description:
          "Transmissão ao vivo direto para o além.\n\nMagia: Destrói um monstro do oponente em campo.",
      },
      DARK_TRAP: {
        name: "Armadilha Sombria",
        description:
          "Um alçapão de cristais aguarda passos descuidados.\n\nArmadilha: Destrói um monstro do oponente em campo.",
      },
      REVERSE_TRAP: {
        name: "Contra-Ataque",
        description:
          "Um espelho encantado devolve a força do golpe.\n\nArmadilha: Reduz o ataque de um monstro inimigo em 20 pontos.",
      },
      IRON_BARRIER: {
        name: "Barreira de Ferro",
        description:
          "Uma muralha erguida no instante do impacto.\n\nArmadilha: Aumenta a defesa de um monstro aliado em 25 pontos.",
      },
      SNARE_TRAP: {
        name: "Armadilha de Recuo",
        description:
          "Uma rede oculta força o invasor a recuar.\n\nArmadilha: Retorne um monstro inimigo do campo para a mão do oponente.",
      },
      THORN_SNARE: {
        name: "Raízes Aprisionadoras",
        description:
          "Vinhas surgem do solo para deter o avanço inimigo.\n\nArmadilha: Altera a posição de um monstro inimigo no campo.",
      },
      EMERGENCY_REVIVE: {
        name: "Choque de Reanimação",
        description:
          "Nada que alguns milhares de volts não resolvam.\n\nArmadilha: Revive um monstro do seu cemitério para o seu campo.",
      },
    },
  },
  en: {
    menu: {
      title: "TOON CASTLE",
      select_diff: "Select Difficulty:",
      start: "START GAME",
      guide: "GUIDE",
      easy: "Easy",
      medium: "Medium",
      tutorial: "TUTORIAL",
      loading_assets: "Loading cards...",
    },
    rotate_overlay: {
      title: "Rotate your device",
      subtitle: "Toon Castle is designed to be played in landscape mode.",
    },
    tutorial: {
      step_1:
        "Welcome to Toon Castle, challenger! Before you face the real dangers of the castle, let's go over the basics of dueling. Keep an eye on your resources.",
      step_1b:
        "If you already know the rules, you can click 'SKIP TUTORIAL' at the top of the screen. To advance dialogs at any time, click the button or press SPACE / ENTER on your keyboard. Let's begin!",
      step_2:
        "These are your Life Points (LP). If they hit zero, you lose the duel!",
      step_3:
        "And here's your available mana/energy for playing cards on the field.",
      step_4:
        "This is your deck. You have 20 cards and draw one every turn. If you run out of cards, you 'Deck Out' and lose the match.",
      step_5:
        "You start the duel with 5 cards from your deck, but pay attention: your hand limit is 6. To play any card on the field, you must pay its mana cost. Let's learn about each card type.",
      step_5a:
        "This is a Monster Card.\n\nIt has Attack (ATK) and Defense (DEF) points, and may also carry passive traits (such as Taunt, Piercing, or Lifesteal).\n\nYou can summon it in Attack Mode (face-up) or Defense Mode (face-down).",
      step_5b:
        "This is an Effect Monster. It's summoned just like a normal monster, but has a special ability — some trigger immediately when summoned in Attack Mode, while others can be activated starting on the next turn.",
      step_5c:
        "This is a Spell Card. They have a direct impact on the opponent or cards on the field! They can be quick-played straight from your hand or activated on the field during your Main Phase (but never in the Battle Phase).",
      step_5d:
        "This is a Trap Card. It doesn't have a quick activation. You need to set it on the field (face-down) and you can only activate it on the next turn, either in the Main Phase or during Battle, to surprise your opponent!",
      step_6:
        "Now let's head to the battlefield. It contains the spaces to summon your cards and the Graveyard zone.",
      step_6a:
        "This is where the Monster Zone is located, which has a limit of 3 summons (for both normal and effect monsters).",
      step_6b:
        "This is Spell Zone, where you can place Spell or Trap cards. But pay attention: to activate a Spell card from your hand, you must have an available space in this zone.",
      step_6c:
        "The Graveyard Zone is where used cards and those destroyed in combat and/or by effects are sent.",
      step_7:
        "This is your Phase Control. Each turn is divided into stages and you will use this button to transition between them — with the exception of the start of the turn.",
      step_7a:
        "Normally, the turn begins in the Draw Phase. Here, the button remains locked indicating the phase, and you draw by clicking on your Deck or pressing SPACE.",
      step_7b:
        "However, take note: the player going first on Turn 1 doesn't draw a card and has no Battle Phase, going straight into the Main Phase! From this point on, the button shows your next available action.",
      step_7c:
        "The Main Phase is your setup window to summon cards. Notice that the button already displays the option to advance to Battle once your plays are done.",
      step_7d:
        "During the Battle Phase, your monsters attack. Keep in mind that attacking is always optional if you prefer staying defensive.",
      step_7e:
        "Once you finish attacking or decide not to battle, simply click the button again to end your turn and hand control to the opponent.",
      step_8:
        "Now that you know the flow, let's jump into practice! Since this is our first turn, we are in the Main Phase — which is why the button already offers the option to advance to battle once you're ready.",
      step_8a:
        "Let's bolster our defenses. Click and drag your Monster Card to one of the available Monster Zones on the field to summon it.",
      step_9:
        "Excellent! Now set your monster's battle position:\n\nAttack: Face-up, ready to fight.\nDefense: Face-down, protecting your LP.\n\nNote: The position can only be changed on your next turn!",
      step_10:
        "When summoning the card, its mana cost is automatically deducted from your pool!",
      step_11:
        "Whenever needed, you can click on any card on the field to inspect it or use its actions. Click on your monster now.",
      step_11a: "Click the 'DETAILS' button to open the card's full profile.",
      step_11b:
        "Here you can check the card's Attack, Defense, Description, and abilities in detail. Close the window to continue.",
      step_12:
        "Now let's learn how to use a Spell Card. Drag 'Fireball' from your hand to the Spell Zone on the field!",
      step_12a:
        "Click the 'ACTIVATE' button to cast the card's effect immediately and send it to the Graveyard.",
      step_13:
        "The Graveyard stores all discarded, destroyed, or resolved Spell cards. Click on the Graveyard pile to interact with it.",
      step_13a:
        "Click the 'DETAILS' button to open the Graveyard view and see the recently used Spell Card.",
      step_13b:
        "Here you can inspect all cards discarded during the match. Close the window to continue.",
      step_13c:
        "In standard matches, you can only change battle position on the following turn and attacking is always optional. However, since this is the tutorial, let's make an exception so you can learn how to fight: click on your monster and switch it to Attack Mode!",
      step_14: "Now that field is set, let's get ready for battle!",
      step_15: "Click the Phase button to advance to the BATTLE PHASE.",
      step_16:
        "The opponent summoned a monster! As long as it is on the field, the opponent's Life Points are protected.",
      step_16a:
        "Select your monster on the field and declare an attack to destroy it!",
      step_16b:
        "Target the opponent's monster to execute the attack! (Tip: use Right Click or ESC to cancel aiming or actions)",
      step_16c:
        "With the enemy monster destroyed, the opponent is open to direct attacks! However, remember the rule: each monster can only attack once per turn.",
      step_17:
        "Since we have no other monsters ready to attack, your Battle Phase is over. Click the Phase button to end your turn.",
      step_18:
        "Training complete! You have mastered the fundamentals of the duel and are now ready to face the challenges of Toon Castle. Good luck!",
      next_btn: "NEXT",
      finish_btn: "FINISH",
      menu_btn: "BACK TO MENU",
      play_btn: "PLAY NOW",
      skip_btn: "SKIP TUTORIAL",
      sections: {
        intro: "INTRODUCTION",
        resources: "RESOURCES",
        cards: "CARD TYPES",
        field: "BATTLEFIELD",
        phases: "TURN PHASES",
        practice: "HANDS-ON",
        combat: "COMBAT",
        complete: "COMPLETE",
      },
    },
    guide: {
      title: "THE TOWER ASCENSION",
      lore:
        "Toon Castle is not just a fortress; it is a test of will. \n\n" +
        "They say at the top of the tower, reality molds to the victor's desires. " +
        "But the path is guarded by sentinels who know no mercy.",
      rules:
        "- Advance floor by floor defeating the guardians.\n" +
        "- Your cards are the only link to the outside world.\n" +
        "- Defeat means returning to the cold floor of the entrance.",
      details:
        "- Each card has Attack and Defense.\n• Winner is whoever reduces the opponent's HP to zero.\n• Choose your difficulty wisely!",
      footer: "Destiny awaits at the top",
      close: "CLOSE",
    },
    name_scene: {
      title: "Enter your name",
      warnings: {
        empty_name: "Name cannot be empty!",
        too_long_name: "Name cannot exceed {max} characters",
      },
      confirm: "CONFIRM",
      back_to_menu: "BACK TO MENU",
      back: "BACK",
    },
    pause_scene: {
      paused: "PAUSED",
      resume: "RESUME",
      forfeit: "SURRENDER",
      controls_btn: "CONTROLS",
      controls_title: "CONTROLS & SHORTCUTS",
      controls: [
        "• Left Click: Select and interact",
        "• Drag & Drop: Play cards from hand",
        "• Right Click / ESC: Cancel aiming or selection",
        "• SPACE: Draw card during Draw Phase",
        "• ENTER / SPACE: Advance dialogs",
      ],
      back: "BACK",
    },
    deck_preview: {
      title: "BATTLE PREPARATION",
      subtitle: "Reviewing {name}'s cards",
      cards: "cards",
      start_duel: "START DUEL",
      labels: {
        all: "ALL",
        mana: "MANA",
        monster: "MONSTER",
        effect_monster: "EFFECT M.",
        spells: "SPELLS",
        traps: "TRAPS",
      },
    },
    battle_scene: {
      opponent: "OPPONENT",
      draw_notice: "SPACE: DRAW CARD | DRAG TO PLAY",
      opponent_draw_notice: "OPPONENT'S DRAW PHASE",
      draw_phase: "DRAW PHASE",
      main_phase: "MAIN PHASE",
      battle_phase: "BATTLE PHASE",
      turn_ended: "TURN ENDED",
      zone_occupied: "ZONE ALREADY OCCUPIED",
      insufficient_mana: "INSUFFICIENT MANA",
      turn_label: "TURN",
      graveyard: "GRAVEYARD",
      revive: "REVIVE",
      win_battle: "YOU WIN!",
      lose_battle: "YOU LOSE!",
      battle_buttons: {
        to_battle: "START BATTLE",
        end_turn: "END TURN",
        details: "DETAILS",
        active: "ACTIVATE",
        set: "SET",
        attack: "ATTACK",
        change_pos: "CHANGE POS.",
        flip: "FLIP",
        back_to_menu: "BACK TO MENU",
        surrender: "SURRENDER",
        rematch: "REMATCH",
        play_again: "PLAY AGAIN",
        next_duel: "NEXT DUEL",
      },
      game_over: {
        deck_out_win: "Opponent ran out of cards!",
        deck_out_lose: "You ran out of cards!",
        summary: "Turns: {turns}  •  Remaining LP: {lp}",
      },
      card_types: {
        MONSTER: "MONSTER",
        SPELL: "SPELL",
        TRAP: "TRAP",
        EFFECT_MONSTER: "EFFECT MONSTER",
        EFFECT: "EFFECT",
      },
      combat_notices: {
        select_attack_target: "SELECT THE ATTACK TARGET",
        invalid_own_card: "YOU CANNOT ATTACK YOUR OWN CARDS!",
        direct_attack: "DIRECT ATTACK",
      },
      effect_notices: {
        select_target: "SELECT THE TARGET",
        invalid_target: "INVALID TARGET",
        no_target_type_found: "NO {type} IN THIS GRAVEYARD!",
        no_valid_graveyard: "NO VALID TARGETS IN GRAVEYARD",
        select_graveyard: "SELECT A GRAVEYARD",
        action_canceled: "ACTION CANCELED",
        field_full: "FIELD FULL!",
        sent_to_graveyard: "HAND LIMIT REACHED! {targetName} SENT TO GRAVEYARD",
        response_title: "RESPONSE WINDOW",
        response_message:
          "An attack has been declared. Would you like to activate a card or effect?",
        confirm_btn: "ACTIVATE",
        cancel_btn: "NO",
        select_valid_response: "SELECT A CARD OR EFFECT TO ACTIVATE",
      },
      coin_flip: {
        title: "COIN FLIP",
        subtitle: "Call a side to decide who goes first on Turn 1",
        heads: "HEADS",
        tails: "TAILS",
        flipping: "FLIPPING COIN...",
        player_starts: "YOU GO FIRST!",
        opponent_starts: "OPPONENT GOES FIRST!",
      },
    },
    history_log: {
      turn_started: "Turn {turnCount} started by {actor}",
      play_card: "{side} played {cardName} in {mode} position",
      battle_resolved:
        "{attackerName} attacked {targetName} dealing {damage} damage!",
      direct_attack:
        "{attackerName} attacked directly dealing {damage} damage!",
      effect_activated: "{cardName}'s effect was activated ({effectType})",
    },
    cards: {
      IRON_SENTINEL: {
        name: "Iron Sentinel",
        description:
          "An ancient guardian with an impenetrable shield.\n\nTaunt: While face-up, attacks targeting other monsters are redirected to this card.",
      },
      ALLIGATOR_WARRIOR: {
        name: "Alligator Warrior",
        description:
          "An eccentric and wacky warrior with monstrous power.\n\nPiercing: When attacking a Defense Mode monster, excess damage hits the opponent's LP.",
      },
      KING_KNIGHT: {
        name: "Skeleton King",
        description:
          "A monarch of a forgotten empire.\n\nLifesteal: Restores your LP equal to the battle damage dealt to the opponent.",
      },
      LITTLE_KNIGHT: {
        name: "Toon Knight",
        description:
          "Mounted on his trusty wooden horse, training to become a legendary paladin.",
      },
      GOBLIN_HORDE: {
        name: "Goblin Horde",
        description:
          "Small and noisy scouts of the dark woods who make up for their size by attacking in swarms.",
      },
      RED_DRAGON: {
        name: "Red Dragon",
        description:
          "The winged dread of the mountain peaks. Always looking to make a meal out of unsuspecting foes.",
      },
      APPRENTICE_WIZARD: {
        name: "Apprentice Wizard",
        description:
          "Still learning how not to blow things up.\n\nOn Summon: Draw 1 card.",
      },
      PIED_PIPER_RAT: {
        name: "Pied Piper Rat",
        description:
          "With a hypnotic melody he charms little critters.\n\nOn Summon: Draw 2 cards.",
      },
      BARD: {
        name: "Wandering Bard",
        description:
          "His songs disrupt enemy formations on the battlefield.\n\nOn Summon: Change a monster's battle position on the field.",
      },
      PRIESTESS: {
        name: "Priestess of Light",
        description:
          "Channels heavenly prayers to mend the wounded.\n\nOn Summon: Bless the player restoring 35 LP.",
      },
      BANDIT_ARCHER: {
        name: "Bandit Archer",
        description:
          "Legend says he takes cues from a certain 'Wood'.\n\nOn Summon: Deal 10 direct damage to the opponent.",
      },
      BABY_DRAGON: {
        name: "Baby Dragon",
        description:
          "Spits an eager burst of flame upon hatching.\n\nOn Summon: Deal 20 damage to the opponent.",
      },
      APPRENTICE_WARRIOR: {
        name: "Trainee Squire",
        description:
          "Clumsy, but a great distraction.\n\nNext Turn: Change a monster's battle position on the field.",
      },
      AMAZON_WARRIOR: {
        name: "Amazon Warrior",
        description:
          "Relentless guardian of the sacred jungle.\n\nNext Turn: Reduce an enemy monster's attack by 15.",
      },
      BOWLER: {
        name: "Boar Rider",
        description:
          "Charges in with his boar to crush defenses.\n\nNext Turn: Reduce an enemy monster's defense by 20.",
      },
      DARKNESS_WIZARD: {
        name: "Darkness Wizard",
        description:
          "Channels forbidden arts of necromancy.\n\nNext Turn: Return an enemy monster to the opponent's hand.",
      },
      VALKYRIE: {
        name: "Celestial Valkyrie",
        description:
          "Channels eternal grace to lift the fallen.\n\nNext Turn: Choose a monster from any graveyard and revive it on your field.",
      },
      FIRE_BALL: {
        name: "Fireball",
        description:
          "A fiery barrage raining down on the enemy fortress.\n\nSpell: Deal 30 direct damage to the opponent.",
      },
      CHANGE_POS: {
        name: "Game Changer",
        description:
          "A sudden gust throws the target off balance.\n\nSpell: Change an enemy monster's battle position on the field.",
      },
      DESTROY_SPELL: {
        name: "Tornado",
        description:
          "An arcane gale sweeps spells off the arena.\n\nSpell: Destroy an opponent's spell or trap card.",
      },
      BOOST_ATK: {
        name: "Relentless Fury",
        description:
          "Runic flames awaken raw warrior strength.\n\nSpell: Increase a monster's attack by 15.",
      },
      BOOST_DEF: {
        name: "Runic Shield",
        description:
          "A golden ward reinforces the defender's guard.\n\nSpell: Increase a monster's defense by 15.",
      },
      REVIVE_SPELL: {
        name: "Revive Spell",
        description:
          "An arcane circle recovers a previously cast spell.\n\nSpell: Return a spell card from your graveyard to your hand.",
      },
      REVIVE_MONSTER: {
        name: "Revive Monster",
        description:
          "Graveyard energy calls a fallen warrior back to battle.\n\nSpell: Revive a monster from any graveyard onto your field.",
      },
      NERF_ATK: {
        name: "Memento",
        description:
          "Dark roots sap the edge from the blade.\n\nSpell: Reduce a monster's attack by 15.",
      },
      BOUNCE: {
        name: "Portal Mirror",
        description:
          "A swirling mirror pulls the intruder back.\n\nSpell: Return an enemy monster from the field to the opponent's hand.",
      },
      POT_OF_LUCK: {
        name: "Pot of Luck",
        description:
          "Fortune favors the bold.\n\nSpell: Draw 2 cards.",
      },
      REGEN_FLOWER: {
        name: "Flower of Life",
        description:
          "A golden nectar that mends your wounds.\n\nSpell: Restore 40 Life Points.",
      },
      MANA_CRYSTAL: {
        name: "Mana Crystal",
        description:
          "Pure energy channeled straight into the duel.\n\nSpell: Gain 2 mana.",
      },
      ICE_SHIELD: {
        name: "Ice Shield",
        description:
          "A glacial barrier wraps around the defender.\n\nSpell: Increase a monster's defense by 30.",
      },
      ACID_MIST: {
        name: "Acid Mist",
        description:
          "Corrosive fumes that melt through the thickest armor.\n\nSpell: Reduce an enemy monster's defense by 25.",
      },
      BLAZING_BLADE: {
        name: "Blazing Blade",
        description:
          "Forged on a lava altar to ignite the battlefield.\n\nSpell: Increase a monster's attack by 25.",
      },
      EMERGENCY_DOSE: {
        name: "Emergency Dose",
        description:
          "The nurse swears it's just a tiny pinch.\n\nSpell: Restore 70 Life Points.",
      },
      ARCANE_EXORCISM: {
        name: "Arcane Exorcism",
        description:
          "Broadcast live straight to the afterlife.\n\nSpell: Destroy an opponent's monster on the field.",
      },
      DARK_TRAP: {
        name: "Dark Trap",
        description:
          "A crystal pitfall awaits careless footsteps.\n\nTrap: Destroy an opponent's monster on the field.",
      },
      REVERSE_TRAP: {
        name: "Counterattack",
        description:
          "An enchanted mirror turns the blow back.\n\nTrap: Reduce an enemy monster's attack by 20.",
      },
      IRON_BARRIER: {
        name: "Iron Barrier",
        description:
          "A forged bulwark raised at the moment of impact.\n\nTrap: Increase an allied monster's defense by 25.",
      },
      SNARE_TRAP: {
        name: "Snare Trap",
        description:
          "A hidden net forces the intruder to retreat.\n\nTrap: Return an enemy monster from the field to the opponent's hand.",
      },
      THORN_SNARE: {
        name: "Thorn Snare",
        description:
          "Vines burst from the ground to halt the enemy advance.\n\nTrap: Change an enemy monster's battle position on the field.",
      },
      EMERGENCY_REVIVE: {
        name: "Shock Revival",
        description:
          "Nothing a few thousand volts can't fix.\n\nTrap: Revive a monster from your graveyard onto your field.",
      },
    },
  },
};
