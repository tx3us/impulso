# Android 5.6 - feedback de evolucao (06/12/2026)

- Avisos de XP, nivel e rank para missoes, foco e habitos apos confirmacao de escrita, sem mudar as regras de pontuacao. Respeita movimento reduzido e evita repetir XP de habitos no mesmo dia. Orientacao curta no formulario de missao.
- 48 cenarios web e 2 suites Java aprovados, incluindo promocao de rank, ganho de nivel e falha de gravacao. Build debug e assinatura v2 verificados. Atualizacao 5.6 no Moto G10 confirmada; duas missoes e 50 XP existentes preservados apos encerramento e reabertura. Novos avisos validados em navegador, sem criar ou editar registros pessoais no aparelho.
- Pendentes: verificacao fisica de cada aviso, OAuth/Drive real, exportacao/importacao nativa e lembretes com app fechado.

# Android 5.5 - HUD visual (06/12/2026)

- Rank e radar separados, controles de periodo antes do grafico, navegacao e formularios refinados. Dois temas e seis ranks automaticos mantidos. Sem alteracao da logica de dados.
- 48 cenarios web aprovados em tres larguras; 2 suites Java aprovadas. Build debug e assinatura v2 verificados. Atualizacao in-place 5.5 e abertura no Moto G10 confirmadas; inspecao visual de Hoje, Status, Foco e Mais. Sem limpeza dos dados.
- OAuth/Drive real, persistencia de registros reais, arquivos nativos e lembretes em segundo plano ainda pendentes.

# Android 5.4.1 - registro de validacao (06/12/2026)

- Debug APK 5.4 e 5.4.1 compilados com JDK 17, Gradle 8.13, Platform 35 e Build Tools 35.0.0. Assinatura APK v2 verificada.
- SDK Manager oficial 19.0 utilizado porque a ferramenta mais recente foi bloqueada pelo controle de aplicativos do Windows. Nenhuma protecao desabilitada.
- Moto G10 / Android 11: instalacao inicial, atualizacao in-place para 5.4.1, inicializacao, navegacao Hoje/Foco/Status/Financas/Mais e reabertura apos force-stop verificadas. Sem crash do pacote observado no buffer de crashes consultado.
- Contraste do controle selecionado no radar corrigido e conferido no aparelho. Teste automatizado exige 4.5:1 em seis ranks e dois temas, em tres larguras.
- Pendentes: persistencia de registros reais, exportacao/importacao nativa, lembretes com app fechado, OAuth/Drive real e matriz de outros Androids. A assinatura debug nao e de distribuicao.

As notas abaixo documentam a etapa historica 4.4; o estado de compilacao e instalacao foi superado pelo registro acima.

# Impulso Android 4.4

Estado: base nativa implementada, **ainda não compilada nem instalada**.

## Arquitetura
- WebView com conteúdo estático em https://appassets.androidplatform.net/assets/index.html; apenas arquivos empacotados com nome permitido e endpoint de importação temporário são atendidos. A permissão INTERNET existe desde 5.0 para a camada nativa Google; a WebView continua sem rede externa. Links HTTPS externos exigem confirmação e abrem no navegador do sistema, fora do WebView.
- Sem acesso geral a arquivos, conteúdo de terceiros ou pop-ups. Ponte nativa restrita às operações de arquivo, com identificadores e tamanhos limitados. CSP bloqueia frames e scripts externos.
- Armazenamento DOM local com origem estável, salvo no sandbox do aplicativo. Desinstalar ou limpar dados pode apagar o progresso. Não há migração automática do navegador: exporte e importe pelo backup.
- Exportação e importação via Storage Access Framework, com seleção explícita do usuário. Backup normal até 5 MB; cópia bruta de emergência até 12 MiB no Android, não importável. Restauração aguarda confirmação de gravação do backup de segurança; se o usuário cancelar, não altera dados.
- Botão voltar fecha diálogos, retorna no histórico e protege alterações pendentes de armazenamento. Insets, teclado e recuperação de processo de renderização previstos.

## Compilação futura
Instale JDK 17, Android SDK Platform 35, Build Tools 35.0.0 e Gradle 8.13 (ou Android Studio compatível com AGP 8.13.2). Configure JAVA_HOME e ANDROID_HOME. Execute android/build-apk.ps1 apenas quando solicitado. O Gradle sincroniza os JS/CSS/HTML da raiz. Não inclui testes, backups ou dados do usuário. Não instale sem autorização.

## Validação obrigatória antes de uso
- Compilar e testar em emulador/dispositivo Android 8+ e Android 15+. Validar origem offline, CSP, ponte e teclado/insets, acessibilidade, botão voltar, morte de processo, persistência ao reabrir e atualização.
- Exportar/importar backups completos e antigos, cancelamento, arquivos inválidos, arquivos grandes e falhas de escrita. Testar armazenamento local real.
- Verificar Android System WebView atualizado. O aplicativo não garante compatibilidade com WebViews antigos.
- Lembretes nativos aproximados via AlarmManager implementados no código, com permissões, janela livre na agenda, silêncio e reagendamento após reinício. Não compilados nem testados em Android real; economia de bateria, permissões e parada forçada podem impedir avisos.
- A autorização Google e a sincronização foram implementadas em código; falta configurar OAuth, compilar e testar. Não há servidor próprio ou conexão bancária. Consulte GOOGLE_SYNC.md.

## Preparacao do computador
Java 17 e Gradle 8.13 foram obtidos em pastas separadas em %LOCALAPPDATA%\ImpulsoDev, com verificacao de checksums. Java 25 e PATH global preservados.
Execute Preparar-Android.cmd: abre os termos oficiais do SDK, pede confirmacao explicita, baixa o SDK Windows dos metadados oficiais, solicita licencas pelo sdkmanager, instala Platform 35 e Build Tools 35.0.0 e chama build-apk.ps1.
Nenhuma aceitacao automatica de termos. Nenhum comando adb install. O APK de teste sera gerado apenas se o build e a verificacao de assinatura passarem.
build-apk.ps1 -PrepareOnly gera/verifica assinatura de debug e oauth-debug.txt, sem precisar do SDK. Use o SHA-1 registrado para o cliente OAuth Android. A chave de debug nao e para distribuicao de producao.
A preparacao inicial de Java, Gradle e assinatura debug passou; SDK, compilacao, OAuth e testes Android reais continuam pendentes.