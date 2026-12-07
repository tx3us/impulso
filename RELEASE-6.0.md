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
