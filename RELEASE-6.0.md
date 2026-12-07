# Impulso 6.0 RC9.1 - cofre em laboratório, continuidade Codex (07/12/2026)

- Base f59c5b6; trabalho do Codex encontrado localmente, sem commit: SecureVault.java (AES-256-GCM/AndroidKeyStore, AtomicFile, fsync, revisão CAS), SecureVaultBridge.java (WebMessageListener com origem/frame principal, limite de requisições, worker único), vault-migration.js, painel de ensaio e teste vault-rehearsal. Dependência AndroidX WebKit 1.12.1 adicionada pelo Codex.
- Continuidade: validação estrutural de JSON interno no Java, limite global de 250 mil nós, profundidade 32, contêineres de até 20 mil itens, chaves duplicadas/proibidas, valores numéricos finitos. A validação não substitui schema por módulo. IDs de solicitação com prefixo aleatório por carregamento e mensagens de erro adicionais. VersionCode 19, versionName 6.0-rc9.1.
- Build offline debug/sandbox/releasecheck/release APK/AAB e lintRelease concluídos; 0 erros, 6 avisos (antes 5). Assinatura sandbox e ausência de INTERNET/application-debuggable no release conferidas. Sintaxe JS, regressão 69/69 navegador, 3/3 Java e 1/1 Node. Teste do cofre no navegador usa ponte simulada, não substitui teste nativo de entradas hostis.
- APK sandbox RC9.1 instalado no Moto G10. Cópia protegida criada e autenticada na revisão 2 pela interface real; parada forçada/reabertura e nova conferência da mesma revisão 2 bem-sucedidas. Apenas dados fictícios. Edição principal não atualizada nesta etapa; nenhum registro original removido.
- Limitações e próximos passos do Ciclo 1: testar adulteração, chave indisponível, interrupção durante commit e conflitos nativos com fixture isolada; implementar leitura e migração transacional com recuperação antes do corte, incluir cópias automáticas e revisar legado. Cofre experimental não é fonte primária; localStorage/IndexedDB continuam sem criptografia adicional. Ponte anterior ainda existe; verificar origem de todas as capacidades antes de concluir a blindagem. Reavaliar CVEs do AndroidX WebKit e dependências resolvidas; não houve nova consulta nesta etapa. Google Drive permanece desativado em produção. Não iniciar Ciclo 2 ainda.


# Impulso 6.0 RC9 - Ciclo 1, etapa de integridade (07/12/2026)

- Base adc7db6. Stack e dependências existentes preservadas; sem bibliotecas novas.
- restorejournal.js: lista única de 25 chaves, diário persistente write-ahead de alterações, conferência de escrita, rollback antes de inicializar módulos, bloqueio de gravações se recuperação falhar. Recusa sem alteração se o diário não couber na quota. Resgate técnico inclui diário pendente sob confirmação existente.
- MainActivity: seletor SAF aceita somente content://; resultados de importação após encerramento são descartados.
- 18/18 testes direcionados na primeira passagem; regressão final 66/66 web, 3/3 Java e 1/1 Node. Sintaxe JS verificada; Java compilado; Lint release 0 erros/5 avisos; APK/AAB recompilados; release sem INTERNET e não depurável. Não existe typecheck TypeScript configurado.
- Três variantes RC9 instaladas no Moto G10; sandbox aberto com missão fictícia e 0 XP preservados; edição principal aberta com 50 XP e guia 2/4 preservados. Teste de interrupção simulado por diário parcial e reload no navegador, não por queda física de energia.
- Limitações: localStorage não oferece transações ACID nem garantia de flush físico; diário temporariamente contém cópias em texto claro, exige espaço adicional, e não garante exclusão mútua entre abas/processos. Falha de quota é deliberadamente segura. Antes de declarar Ciclo 1 concluído: migração segura para armazenamento autenticado com Android Keystore, proteção das cópias locais, verificação de isolamento da ponte por frame, testes de interrupção física e concorrência. Google Drive permanece experimental e desativado em release. Não iniciar Ciclo 2 até validar essas pendências críticas.

# Impulso 6.0 RC8.2 - reforço de segurança (07/12/2026)

- Revisão estática da base e395d20 e 14 commits acessíveis; correções de sessão/autorização Google, confirmação de desconexão, validação estrutural de backups, restrição de página e estabilidade da exportação. Relatório e pendências em AUDITORIA-SEGURANCA.md.
- VersionCode 17. Regressão 63/63 web, 3/3 Java, 1/1 relógio; APKs e AAB compilados, assinaturas de laboratório verificadas, Lint release 0 erros/5 avisos. Release sem INTERNET e não depurável.
- Três edições de laboratório atualizadas no Moto G10; Home principal conferida com 50 XP e guia 2/4. Nenhum registro pessoal substituído, nenhuma autorização Google.
- Inventário de 52 coordenadas Maven extraídas do relatório Gradle consultadas no OSV: zero correspondências. Não substitui auditoria completa. Sem publicação final; riscos residuais e próximos passos documentados.


# Impulso 6.0 RC8.1 - qualidade funcional e visual (07/12/2026)

- Consolidação da RC8 que estava local: cinco seções de execução independentes, acesso direto ao foco pelo dock, marca completa somente na Home, formulário recolhível, correção de largura financeira e layout.
- RC8.1 versionCode 16: protege rascunho ao editar pela lista e ao tocar novamente na edição atual; cancelar novo rascunho disponível; formulário fecha ao salvar, sem manter teclado; navegação de seção retorna ao topo, links internos abrem details ancestrais, título segue a aba selecionada; busca de configurações aceita tema, aparência, preferências e termos de privacidade/backup; lista de missões em grade com áreas de toque consistentes.
- Regressão completa RC8.1: 60/60 cenários web em 320/390/1280 px, 3/3 Java e 1/1 Node. Inclui auditoria de 37 seções x 2 temas x 3 larguras (222 inspeções de largura/overflow com missão longa), proteção de rascunho, edição e cancelamento, histórico, links, busca, início/pausa do foco e continuidade ao navegar. Não equivale a teste visual humano de todos os estados.
- APK debug, sandbox, releasecheck, release unsigned e AAB recompilados. Três variantes de teste com assinatura verificada e instaladas no Moto G10; Home principal conferida fisicamente, 50 XP e 2/4 etapas iniciais preservados. Tema claro testado em navegador; conferência física ainda inconclusiva. Não foram substituídos registros pessoais.
- Prioridade: qualidade e funcionalidade antes de novos módulos; continuar auditoria manual em dados de teste, especialmente formulários com teclado, tema claro, status, finanças e outros módulos com dados preenchidos. Pendentes Google Drive real, Androids recentes, lembretes após reboot e assinatura de produção. Sem pagamentos.


# Impulso 6.0 RC7 - Ascensão, redesign visual (07/12/2026)

- Nova camada ascensao.css e ascensao.js: hierarquia editorial, superfícies neutras, menos molduras e um acento automático por rank. Inspiração conceitual em Solo Leveling e Blue Lock sem reproduzir interfaces ou personagens. Dois temas preservados.
- Home reorganizada: rank em tipografia ampliada, painel assimétrico, ação principal antes das métricas, explicações e controles secundários do mentor recolhidos, navegação de seções deslocada para depois do conteúdo inicial. Todos os controles existentes continuam disponíveis.
- Foco centralizado, duração em controle segmentado, CTA principal claro; menu Mais em listas agrupadas sem caixas individuais; simplificação de cards, botões, formulários, status e superfícies financeiras. Regras de XP, ranks e dados não alteradas.
- VersionCode 14. APKs debug e sandbox compilados, assinaturas v2 verificadas e ambos instalados no Moto G10. Conferência visual física de Home, status, menu e foco em tema escuro; principal mantém 50 XP. Tema claro e responsividade verificados nos testes de navegador. 54/54 cenários de regressão em 320, 390 e 1280 px aprovados.
- Próximos refinamentos: acesso direto ao cronômetro pelo dock Foco e separação da longa área de execução; simplificação individual dos módulos restantes, revisão física do tema claro e acessibilidade visual. APK/AAB release e edição releasecheck ainda não recompilados nesta etapa. Permanecem pendentes assinatura de produção, Google Drive real, outros Androids e avisos Lint. Nenhum pagamento nem envio de registros pessoais.

# Impulso 6.0 RC6 - estabilidade nativa e validação de produção (07/12/2026)

- VersionCode 13. Tratamento explícito de falhas ao gravar agendamento/cancelamento de lembretes e lista de cópias Google. Status informativo da nuvem usa apply; sincronização durável preservada. Reagendamento via receiver protege contra exceções; título de notificação identifica edição.
- Nova variante releasecheck, pacote separado br.com.impulso.local.releasecheck, nome Impulso Validação, configurações release não depuráveis, sem INTERNET, assinatura debug para laboratório. A interface conserva marcador Impulso Teste. Não é distribuição definitiva.
- Build debug, sandbox, releasecheck, release APK e AAB concluído. Manifestos finais release e releasecheck conferidos sem INTERNET e sem application-debuggable; três variantes de teste assinadas v2 e instaladas no Moto G10. Lint release: 0 erros, 6 avisos (antes 10), sem supressões. Revisão documentada em android/DISTRIBUICAO.md.
- Regressão RC6: 54/54 navegador, 3/3 Java, 1/1 Node. Edição releasecheck criada sem registros pessoais, missão fictícia RC6_Validacao salva, reinicialização completa do Moto G10 confirmada via sys.boot_completed=1 e uptime 43 s (antes 2915 s), missão permanece aberta após boot. Edição principal reaberta e mantém 50 XP e guia 2/4.
- Pendências: teste de entrega de lembretes após reboot, outros Androids/SDK, revisão dos seis avisos restantes, OAuth real autorizado com dados fictícios, política pública e contato do responsável, chave de produção e migração. Nenhuma chave definitiva criada, nenhum pagamento, nenhum envio de dados ao Drive. APK/AAB de distribuição permanecem sem assinatura definitiva.


# Impulso 6.0 RC5 - preparação de produção (07/12/2026)

- VersionCode 12. Edições debug e sandbox compiladas, assinaturas v2 verificadas e instaladas no Moto G10. Edição principal conferida com 50 XP e duas etapas iniciais concluídas.
- Edição release separada: sem INTERNET e não depurável (manifesto final do APK verificado com aapt). Nuvem bloqueada por BuildConfig.DEBUG, pacote sandbox, ponte, worker e interface. Debug mantém OAuth experimental. Release ainda não foi instalado nem assinado para distribuição.
- APK release unsigned gerado (2.887.766 bytes) e AAB release gerado (2.783.608 bytes); análise lintRelease 0 erros, 10 avisos. Artefatos permanecem no diretório de build local, não publicados.
- Guia de privacidade recolhível em Meus dados, mensagens de cancelamento OAuth, documentação android/DISTRIBUICAO.md e android/GOOGLE_SYNC.md atualizada.
- Regressão completa RC5: 54/54 cenários navegador em três larguras, 3/3 Java e 1/1 relógio. Inclui navegação da RC4 e novos cenários release-privacy.
- Persistência física: após instalação RC5, parada forçada e nova abertura da edição sandbox, missão fictícia recuperada permaneceu aberta com 0 XP. Principal mantém 50 XP. Não testado reinício completo do aparelho nesta fase.
- Pendências: conta/projeto Google Cloud e autorização específica para dados fictícios, assinatura de produção sob custódia do proprietário, estratégia de migração segura da instalação debug, testes em outros Androids e reinício do aparelho, revisão dos avisos Lint e política pública de privacidade/contato. Nenhum dado enviado ao Drive. Não há release final publicado.


# Impulso 6.0 RC4 - navegação e recuperação de estado (07/12/2026)

- RC3: regressão completa 51/51 navegador, 3/3 Java e 1/1 Node aprovada.
- Teste físico em RC3 sandbox: concluir RC2_Teste_A conferiu 25 XP; importar a cópia criptografada de 08:31 (missão aberta), confirmar e salvar a cópia de segurança de 08:42. Após restauração, 0 XP e missão aberta confirmados na interface. Não foi usado backup pessoal.
- RC4 versionCode 11: menu Mais com cabeçalho e pesquisa fixos, espaçamento compacto, busca por múltiplos termos em qualquer ordem, retorno ao topo ao abrir ou pesquisar. Nove testes direcionados em 320, 390 e 1280 px aprovados.
- APK debug e sandbox compilados e assinatura v2 conferida. Ambos instalados in-place no Moto G10; menu novo conferido visualmente e edição principal mantém 50 XP. Regressão completa RC4 ainda pendente.
- Próximas etapas: OAuth real apenas com conta e consentimento específicos, persistência após reinício, Android recentes, revisão de privacidade/distribuição e assinatura de produção. Não há publicação definitiva.


# Impulso 6.0 RC3 - identificação de teste e recuperação (07/12/2026)

- Ambas as edições atualizadas para versionCode 10, APKs debug e sandbox compilados e assinatura v2 verificada. Instalação in-place e abertura no Moto G10 confirmadas.
- Cabeçalho da edição isolada exibe Impulso Teste e marcador TESTE / DADOS ISOLADOS em ambos os temas. Não altera identidade, cores de rank ou cabeçalho da edição principal. Seis testes direcionados aprovados em 320, 390 e 1280 px.
- RC2: regressão completa 51/51 navegador, 3/3 Java e 1/1 Node aprovada; duas edições instaladas e isolamento conferido fisicamente.
- RC2 sandbox: missão fictícia criada, exportação AES-256-GCM para Downloads e confirmação de leitura integral; senha incorreta rejeitada; senha correta aceita, prévia de uma missão validada; confirmação da restauração e exportação criptografada de segurança antes de recarregar. A missão fictícia permanece visível após restauração e atualização RC3. O teste restaurou o mesmo conjunto de registros, não demonstrou substituição de um conjunto diferente; esse caso continua pendente.
- RC3: conferência física do marcador sandbox, 0 XP e missão de teste; edição principal mantém 50 XP e duas etapas iniciais concluídas, sem alteração dos registros. Nenhum envio ao Google.
- Pendências: restauração de conjunto diferente e persistência após reinício, regressão completa RC3, testes Android mais recentes, OAuth real com consentimento, revisão de privacidade/distribuição e assinatura de produção.


# Impulso 6.0 RC2 - privacidade e ambiente isolado (07/12/2026)

- Android versionCode 9; debug 6.0-rc2 e sandbox 6.0-rc2-sandbox compilados, ambos com assinatura APK v2 validada.
- Pacote principal br.com.impulso.local preservado. Edição Impulso Teste usa br.com.impulso.local.sandbox, armazenamento separado e sem permissão INTERNET no APK conferido. A camada nativa recusa conexão Google na edição sandbox; a interface não solicita operações de nuvem.
- Backup automático do Android desativado com allowBackup=false e regras explícitas para Android 11 ou anterior, Android 12+ cloud-backup e device-transfer. Todos os nove domínios suportados excluídos. Backups iniciados pelo Impulso permanecem disponíveis. Referência: https://developer.android.com/identity/data/autobackup
- Testes direcionados sandbox e cloud-sync: 6/6 em 320, 390 e 1280 px. Política XML verificada automaticamente. Android Lint: 0 erros, 10 avisos (RC1: 11). Regressão completa de RC1: 48/48 navegador, 3/3 Java, 1/1 relógio. A regressão completa ainda não foi repetida para RC2.
- Bloqueios: Moto G10 sem ADB; emulador instalado (Medium_Phone_API_37.0) acusa falta de driver de aceleração. Nenhuma configuração de segurança ou virtualização do Windows foi alterada. Instalação e restauração reais ainda não verificadas para RC2. Google Drive real, assinatura de produção, testes de bateria e compatibilidade em outros Androids permanecem pendentes.
- APKs: android/app/build/outputs/apk/debug/app-debug.apk e android/app/build/outputs/apk/sandbox/app-sandbox.apk. Para compilar a edição isolada: Gradle :app:assembleSandbox. Não importar backups pessoais na edição sandbox; usar registros fictícios.


# Impulso 6.0 RC1 - candidato a lançamento (07/12/2026)

## Entregas
- Guia de primeiros passos recolhido no Mentor, acessível em Configurações. Quatro indicadores derivados dos registros reais, sem XP extra, sem criar dados e sem exigir conta.
- Restauração de cópia Google: validar conta, sessão de conexão e assinatura da lista informadas pela ponte antes de aplicar dados locais e depois de preparar a cópia de segurança. A validação não substitui testes reais de concorrência no Drive.
- Orientação de portabilidade corrigida: arquivo exportado também permite recuperar em outro dispositivo.
- APK debug 6.0-rc1, versionCode 8, assinatura v2 conferida. Moto G10 não estava conectado; a última instalação física confirmada é 5.9.
- Android Lint: 0 erros, 11 avisos. Não equivale a auditoria de segurança completa.

- Regressão completa: 48/48 cenários web, 3/3 suites Java e 1/1 teste Node aprovados.

## Bloqueios para lançamento definitivo
- [ ] Instalar RC1 no Moto G10 sem limpar os dados, conferir tema claro/escuro, guia, progresso anterior e navegação.
- [ ] Validar backup criptografado e restauração real em ambiente isolado, sem sobrescrever registros pessoais.
- [ ] Configurar OAuth no Google Cloud, com conta de teste, pacote e assinatura correspondentes. Autorizar explicitamente antes de enviar dados. Validar conflitos e recuperação real.
- [ ] Avaliar regras de extração de dados Android 12+, confirmar isolamento de WebView e revisar avisos Lint. Não alterar commits síncronos necessários à integridade apenas para silenciar avisos.
- [ ] Testar versões recentes do Android e revisar SDK/dependências compatíveis, sem atualizar às cegas.
- [ ] Verificar lembretes após reinício, segundo plano, restrições do SO, consumo de bateria e desempenho.
- [ ] Revisar política de privacidade, informações de distribuição e assinatura de produção. Não publicar APK debug como release final. Não armazenar chave/credencial no Git.

## Retomada
Histórico e testes físicos até 5.9 estão em RETOMADA.md. Usar tests/run.ps1 quando permitido pela política do Windows. A conexão Google é opcional; os dados locais continuam disponíveis sem internet. A versão final 6.0 depende dos testes acima.
